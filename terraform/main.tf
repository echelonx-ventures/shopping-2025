# Terraform Configuration for EasyShop Production Infrastructure
# Oracle Cloud Infrastructure (OCI) Always Free Tier
# Single VM.Standard.E2.1.Micro instance (2 OCPU, 1GB RAM) running all services via Docker

terraform {
  required_version = ">= 1.0"
  required_providers {
    oci = {
      source  = "oracle/oci"
      version = "~> 5.0"
    }
    tls = {
      source  = "hashicorp/tls"
      version = "~> 4.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.0"
    }
  }

  backend "local" {
    path = "terraform.tfstate"
  }
}

provider "oci" {
  region = var.region
}

# ============================================================
# Variables
# ============================================================
variable "region" {
  description = "OCI Region"
  type        = string
  default     = "ap-mumbai-1"
}

variable "compartment_ocid" {
  description = "Compartment OCID"
  type        = string
}

variable "ssh_public_key" {
  description = "SSH Public Key for instance access"
  type        = string
}

variable "db_password" {
  description = "MySQL Database Password"
  type        = string
  sensitive   = true
}

variable "redis_password" {
  description = "Redis Password"
  type        = string
  sensitive   = true
}

variable "grafana_password" {
  description = "Grafana Admin Password"
  type        = string
  sensitive   = true
}

variable "availability_domain" {
  description = "Availability Domain"
  type        = string
  default     = ""
}

# ============================================================
# Data Sources
# ============================================================
data "oci_identity_availability_domains" "ads" {
  compartment_id = var.compartment_ocid
}

data "oci_core_images" "ubuntu" {
  compartment_id = var.compartment_ocid
  operating_system = "Canonical Ubuntu"
  operating_system_version = "22.04"
  shape = "VM.Standard.E2.1.Micro"
  sort_by = "TIMECREATED"
  sort_order = "DESC"
}

# ============================================================
# Network Resources
# ============================================================
resource "oci_core_virtual_network" "easyshop_vcn" {
  compartment_id = var.compartment_ocid
  cidr_block     = "10.0.0.0/16"
  display_name   = "easyshop-vcn"
  dns_label      = "easyshopvcn"
}

resource "oci_core_internet_gateway" "igw" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_virtual_network.easyshop_vcn.id
  display_name   = "easyshop-igw"
}

resource "oci_core_subnet" "public_subnet" {
  compartment_id        = var.compartment_ocid
  vcn_id                = oci_core_virtual_network.easyshop_vcn.id
  cidr_block            = "10.0.1.0/24"
  display_name          = "easyshop-public-subnet"
  dns_label             = "public"
  prohibit_public_ip_on_vnic = false
  route_table_id        = oci_core_route_table.public_rt.id
  security_list_ids     = [oci_core_security_list.public_sl.id]
}

resource "oci_core_route_table" "public_rt" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_virtual_network.easyshop_vcn.id
  display_name   = "easyshop-public-rt"

  route_rules {
    network_entity_id = oci_core_internet_gateway.igw.id
    destination       = "0.0.0.0/0"
    destination_type  = "CIDR_BLOCK"
  }
}

resource "oci_core_security_list" "public_sl" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_virtual_network.easyshop_vcn.id
  display_name   = "easyshop-public-sl"

  ingress_security_rules {
    protocol    = "6"
    source      = "0.0.0.0/0"
    stateless   = false
    description = "HTTP"
    tcp_options {
      min = 80
      max = 80
    }
  }

  ingress_security_rules {
    protocol    = "6"
    source      = "0.0.0.0/0"
    stateless   = false
    description = "HTTPS"
    tcp_options {
      min = 443
      max = 443
    }
  }

  ingress_security_rules {
    protocol    = "6"
    source      = "0.0.0.0/0"
    stateless   = false
    description = "SSH"
    tcp_options {
      min = 22
      max = 22
    }
  }

  ingress_security_rules {
    protocol    = "6"
    source      = "0.0.0.0/0"
    stateless   = false
    description = "App ports"
    tcp_options {
      min = 3000
      max = 3013
    }
  }

  ingress_security_rules {
    protocol    = "6"
    source      = "0.0.0.0/0"
    stateless   = false
    description = "AI service"
    tcp_options {
      min = 8000
      max = 8000
    }
  }

  ingress_security_rules {
    protocol    = "6"
    source      = "10.0.0.0/16"
    stateless   = false
    description = "Prometheus"
    tcp_options {
      min = 9090
      max = 9090
    }
  }

  egress_security_rules {
    protocol  = "all"
    destination = "0.0.0.0/0"
    stateless = false
  }
}

# ============================================================
# Single Compute Instance (Application Server) - with public IP
# Runs all services via Docker Compose
# ============================================================
resource "oci_core_instance" "app_server" {
  compartment_id = var.compartment_ocid
  availability_domain = var.availability_domain != "" ? var.availability_domain : data.oci_identity_availability_domains.ads.availability_domains[0].name
  display_name = "easyshop-app-server"
  shape = "VM.Standard.E2.1.Micro"

  create_vnic_details {
    subnet_id = oci_core_subnet.public_subnet.id
    assign_public_ip = true
    display_name = "easyshop-app-vnic"
  }

  source_details {
    source_type = "image"
    source_id = data.oci_core_images.ubuntu.images[0].id
  }

  metadata = {
    ssh_authorized_keys = var.ssh_public_key
    user_data = base64encode(templatefile("${path.module}/cloud-init/app-server.yaml", {
      db_password = var.db_password
      redis_password = var.redis_password
    }))
  }

  freeform_tags = {
    Environment = "production"
    Role        = "application"
  }
}

# ============================================================
# Monitoring & Observability
# ============================================================
resource "oci_monitoring_alarm" "high_cpu" {
  compartment_id = var.compartment_ocid
  display_name   = "easyshop-high-cpu"
  namespace      = "oci_computeagent"
  query          = "CpuUtilization[1m].mean() > 80"
  severity       = "CRITICAL"
  is_enabled     = true
  metric_compartment_id = var.compartment_ocid
  destinations   = [oci_ons_notification_topic.alerts.id]
  body           = "High CPU utilization detected on EasyShop application server"
}

resource "oci_ons_notification_topic" "alerts" {
  compartment_id = var.compartment_ocid
  name           = "easyshop-alerts"
  description    = "EasyShop Alert Notifications"
}

resource "oci_ons_subscription" "email_alerts" {
  compartment_id = var.compartment_ocid
  topic_id = oci_ons_notification_topic.alerts.id
  protocol = "EMAIL"
  endpoint = "admin@echelonxventures.org"
}

# ============================================================
# Outputs
# ============================================================
output "app_server_public_ip" {
  description = "Public IP of Application Server"
  value       = oci_core_instance.app_server.public_ip
}

output "app_server_private_ip" {
  description = "Private IP of Application Server"
  value       = oci_core_instance.app_server.private_ip
}

output "vcn_id" {
  description = "VCN OCID"
  value       = oci_core_virtual_network.easyshop_vcn.id
}