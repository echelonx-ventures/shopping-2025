/**
 * TypeScript definitions for @easyshop/storage
 * Unified storage interface for EasyShop Platform
 */

declare module '@easyshop/storage' {
  // =====================================================
  // Types
  // =====================================================

  export interface UploadParams {
    key: string;
    body: Buffer | NodeJS.ReadableStream | string;
    contentType?: string;
    metadata?: Record<string, string>;
    options?: Record<string, unknown>;
  }

  export interface UploadResult {
    success: boolean;
    key: string;
    url: string;
    etag?: string;
    versionId?: string;
    contentType?: string;
    contentLength?: number;
    lastModified?: Date;
    format?: string;
    width?: number;
    height?: number;
    bytes?: number;
    resourceType?: string;
    provider: string;
    error?: string;
  }

  export interface DownloadParams {
    key: string;
  }

  export interface DownloadResult {
    success: boolean;
    key: string;
    body: Buffer | null;
    url: string;
    contentType?: string;
    contentLength?: number;
    lastModified?: Date;
    etag?: string;
    metadata?: Record<string, string>;
    provider: string;
    error?: string;
  }

  export interface DeleteParams {
    key: string;
  }

  export interface DeleteMultipleParams {
    keys: string[];
  }

  export interface DeleteMultipleResult {
    deleted: string[];
    failed: Array<{ key: string; code: string; message: string }>;
    provider: string;
  }

  export interface SignedUrlParams {
    key: string;
    expiresIn?: number;
    operation?: 'getObject' | 'putObject';
    options?: Record<string, unknown>;
  }

  export interface ExistsParams {
    key: string;
  }

  export interface MetadataParams {
    key: string;
  }

  export interface MetadataResult {
    success: boolean;
    key: string;
    url: string;
    contentType?: string;
    contentLength?: number;
    lastModified?: Date;
    etag?: string;
    metadata?: Record<string, string>;
    format?: string;
    width?: number;
    height?: number;
    resourceType?: string;
    provider: string;
    error?: string;
  }

  export interface CopyParams {
    sourceKey: string;
    destinationKey: string;
    options?: Record<string, unknown>;
  }

  export interface CopyResult {
    success: boolean;
    sourceKey: string;
    destinationKey: string;
    url: string;
    copyObjectResult?: Record<string, unknown>;
    provider: string;
  }

  export interface ListParams {
    prefix?: string;
    delimiter?: string;
    maxKeys?: number;
    continuationToken?: string;
  }

  export interface ListResult {
    success: boolean;
    files: Array<{
      key: string;
      size: number;
      lastModified: Date;
      etag?: string;
      format?: string;
      width?: number;
      height?: number;
      storageClass?: string;
      resourceType?: string;
      url: string;
    }>;
    prefixes: string[];
    isTruncated: boolean;
    nextContinuationToken?: string;
    provider: string;
  }

  export interface MultipartUploadParams {
    key: string;
    contentType?: string;
    metadata?: Record<string, string>;
  }

  export interface MultipartUploadResult {
    success: boolean;
    key: string;
    uploadId: string;
    uploadUrl?: string;
    uploadPreset?: string | null;
    provider: string;
  }

  export interface UploadPartParams {
    key: string;
    uploadId: string;
    partNumber: number;
    body: Buffer | NodeJS.ReadableStream;
  }

  export interface UploadPartResult {
    success: boolean;
    key: string;
    uploadId: string;
    partNumber: number;
    etag: string;
    provider: string;
  }

  export interface CompleteMultipartUploadParams {
    key: string;
    uploadId: string;
    parts: Array<{ partNumber: number; eTag: string }>;
  }

  export interface CompleteMultipartUploadResult {
    success: boolean;
    key: string;
    url: string;
    etag: string;
    versionId?: string;
    provider: string;
  }

  export interface AbortMultipartUploadParams {
    key: string;
    uploadId: string;
  }

  export interface HealthCheckResult {
    status: 'healthy' | 'unhealthy';
    provider: string;
    connected: boolean;
    latencyMs?: number;
    error?: string;
    [key: string]: unknown;
  }

  export interface ProviderConfig {
    provider: string;
    [key: string]: unknown;
  }

  // =====================================================
  // StorageProviderInterface
  // =====================================================

  export class StorageProviderInterface {
    initialize(config: Record<string, unknown>): Promise<void>;
    upload(params: UploadParams): Promise<UploadResult>;
    download(params: DownloadParams): Promise<DownloadResult>;
    delete(params: DeleteParams): Promise<boolean>;
    deleteMultiple(params: DeleteMultipleParams): Promise<DeleteMultipleResult>;
    getSignedUrl(params: SignedUrlParams): Promise<string>;
    exists(params: ExistsParams): Promise<boolean>;
    getMetadata(params: MetadataParams): Promise<MetadataResult>;
    copy(params: CopyParams): Promise<CopyResult>;
    list(params?: ListParams): Promise<ListResult>;
    createMultipartUpload(params: MultipartUploadParams): Promise<MultipartUploadResult>;
    uploadPart(params: UploadPartParams): Promise<UploadPartResult>;
    completeMultipartUpload(params: CompleteMultipartUploadParams): Promise<CompleteMultipartUploadResult>;
    abortMultipartUpload(params: AbortMultipartUploadParams): Promise<void>;
    healthCheck(): Promise<HealthCheckResult>;
    shutdown(): Promise<void>;
    getProviderName(): string;
    getConfig(): ProviderConfig;
  }

  // =====================================================
  // Provider Classes
  // =====================================================

  export class S3StorageProvider extends StorageProviderInterface {
    constructor();
    initialize(config: {
      region?: string;
      bucket: string;
      accessKeyId?: string;
      secretAccessKey?: string;
      endpoint?: string;
      forcePathStyle?: boolean;
      sessionToken?: string;
      s3ClientOptions?: Record<string, unknown>;
    }): Promise<void>;
  }

  export class R2StorageProvider extends S3StorageProvider {
    constructor();
    initialize(config: {
      accountId: string;
      bucket: string;
      accessKeyId?: string;
      secretAccessKey?: string;
      region?: string;
      publicUrl?: string;
      s3ClientOptions?: Record<string, unknown>;
    }): Promise<void>;
  }

  export class CloudinaryStorageProvider extends StorageProviderInterface {
    constructor();
    initialize(config: {
      cloudName: string;
      apiKey: string;
      apiSecret: string;
      secure?: boolean;
      cname?: string;
      folder?: string;
      uploadOptions?: Record<string, unknown>;
      uploadPreset?: string;
    }): Promise<void>;
  }

  export class LocalStorageProvider extends StorageProviderInterface {
    constructor();
    initialize(config: {
      basePath?: string;
      publicUrl?: string;
      createDirectories?: boolean;
      maxFileSize?: number;
      allowedMimeTypes?: string[];
    }): Promise<void>;
  }

  // =====================================================
  // StorageProviderFactory
  // =====================================================

  export class StorageProviderFactory {
    constructor();
    createProvider(type: string, config?: Record<string, unknown>): Promise<StorageProviderInterface>;
    registerProvider(type: string, ProviderClass: new () => StorageProviderInterface): void;
    getProvider(type: string, config?: Record<string, unknown>, key?: string): Promise<StorageProviderInterface>;
    setDefaultProvider(provider: StorageProviderInterface, name?: string): void;
    getDefaultProvider(): StorageProviderInterface | null;
    createFromEnv(overrides?: Record<string, unknown>): Promise<StorageProviderInterface>;
    createProviders(config: Record<string, { type: string; [key: string]: unknown }>): Promise<Record<string, StorageProviderInterface>>;
    getCachedProviders(): Map<string, StorageProviderInterface>;
    clearCache(): void;
    shutdownAll(): Promise<void>;
    healthCheckAll(): Promise<Record<string, HealthCheckResult>>;
    getAvailableTypes(): Promise<string[]>;
  }

  // =====================================================
  // Default Export & Helpers
  // =====================================================

  const factory: StorageProviderFactory;
  export default factory;

  export function createFromEnv(overrides?: Record<string, unknown>): Promise<StorageProviderInterface>;
  export function createProvider(type: string, config?: Record<string, unknown>): Promise<StorageProviderInterface>;
  export function getDefaultProvider(): Promise<StorageProviderInterface>;
  export function upload(params: UploadParams & { provider?: StorageProviderInterface }): Promise<UploadResult>;
  export function download(params: DownloadParams & { provider?: StorageProviderInterface }): Promise<DownloadResult>;
  export function delete(params: DeleteParams & { provider?: StorageProviderInterface }): Promise<boolean>;
  export function getSignedUrl(params: SignedUrlParams & { provider?: StorageProviderInterface }): Promise<string>;
  export function exists(params: ExistsParams & { provider?: StorageProviderInterface }): Promise<boolean>;
  export function getMetadata(params: MetadataParams & { provider?: StorageProviderInterface }): Promise<MetadataResult>;
}