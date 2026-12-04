/**
 * Integration catalog: every category of external provider the platform can use,
 * the providers available in each, and the settings each provider needs.
 *
 * Admins configure providers in Admin > Integrations; the screen is generated
 * from this catalog. To offer a new provider, add it here (and an adapter in the
 * service that uses it).
 *
 * Field types: text | secret | textarea | secret_textarea | url | email | number | boolean | select
 *   secret / secret_textarea  encrypted at rest, never sent back to the browser
 *   public: true              safe to expose to the storefront (e.g. a publishable key)
 *
 * ready: true   the platform already uses this provider when it is turned on.
 * Providers without it can be set up and saved, but the store does not use them
 * yet; the admin screen says so. Set it when the provider's adapter is wired.
 *
 * Category modes:
 *   multiple  several providers can be active at once (each payment method, login button, carrier)
 *   single    one active provider is used (email sender, AI model, storage, search)
 */

const CLAUDE_MODELS = [
  { value: 'claude-opus-5-5', label: 'Claude Opus 5.5 (recommended)' },
  { value: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5' },
  { value: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (fastest, lowest cost)' },
  { value: 'claude-fable-5-2', label: 'Claude Fable 5.2 (most capable)' },
];

const CATEGORIES = [
  {
    id: 'payment',
    name: 'Payments',
    description: 'Payment methods offered at checkout. Each active provider appears as an option.',
    mode: 'multiple',
    providers: [
      {
        id: 'stripe',
        name: 'Stripe',
        description: 'Cards, Apple Pay and Google Pay.',
        docs: 'https://dashboard.stripe.com/apikeys',
        fields: [
          { key: 'publishable_key', label: 'Publishable key', type: 'text', required: true, public: true, placeholder: 'pk_live_… or pk_test_…' },
          { key: 'secret_key', label: 'Secret key', type: 'secret', required: true, placeholder: 'sk_live_… or sk_test_…' },
          { key: 'webhook_secret', label: 'Webhook signing secret', type: 'secret', placeholder: 'whsec_…', help: 'From the webhook endpoint for /api/payment/webhook' },
        ],
      },
      {
        id: 'paypal',
        name: 'PayPal',
        description: 'PayPal balance and cards through PayPal checkout.',
        docs: 'https://developer.paypal.com/dashboard/applications',
        fields: [
          { key: 'client_id', label: 'Client ID', type: 'text', required: true, public: true },
          { key: 'client_secret', label: 'Client secret', type: 'secret', required: true },
          { key: 'mode', label: 'Environment', type: 'select', required: true, public: true, default: 'sandbox', options: [{ value: 'sandbox', label: 'Sandbox (testing)' }, { value: 'live', label: 'Live' }] },
          { key: 'webhook_id', label: 'Webhook ID', type: 'text' },
        ],
      },
      {
        id: 'razorpay',
        name: 'Razorpay',
        description: 'Cards, UPI, net banking and wallets (India).',
        docs: 'https://dashboard.razorpay.com/app/keys',
        fields: [
          { key: 'key_id', label: 'Key ID', type: 'text', required: true, public: true, placeholder: 'rzp_live_… or rzp_test_…' },
          { key: 'key_secret', label: 'Key secret', type: 'secret', required: true },
          { key: 'webhook_secret', label: 'Webhook secret', type: 'secret' },
        ],
      },
      {
        id: 'cod',
        name: 'Cash on delivery',
        ready: true,
        description: 'Customers pay when the order arrives.',
        fields: [
          { key: 'max_order_amount', label: 'Maximum order amount', type: 'number', public: true, default: 500, help: '0 means no limit' },
        ],
      },
    ],
  },
  {
    id: 'auth',
    name: 'Login providers',
    description: 'Sign-in buttons on the login and sign-up pages. Each active provider adds a button.',
    mode: 'multiple',
    providers: [
      {
        id: 'google', name: 'Google', docs: 'https://console.cloud.google.com/apis/credentials',
        callbackPath: '/api/user/auth/google/callback',
        fields: [
          { key: 'client_id', label: 'Client ID', type: 'text', required: true },
          { key: 'client_secret', label: 'Client secret', type: 'secret', required: true },
        ],
      },
      {
        id: 'facebook', name: 'Facebook', docs: 'https://developers.facebook.com/apps',
        callbackPath: '/api/user/auth/facebook/callback',
        fields: [
          { key: 'app_id', label: 'App ID', type: 'text', required: true },
          { key: 'app_secret', label: 'App secret', type: 'secret', required: true },
        ],
      },
      {
        id: 'github', name: 'GitHub', docs: 'https://github.com/settings/developers',
        callbackPath: '/api/user/auth/github/callback',
        fields: [
          { key: 'client_id', label: 'Client ID', type: 'text', required: true },
          { key: 'client_secret', label: 'Client secret', type: 'secret', required: true },
        ],
      },
      {
        id: 'apple', name: 'Apple', docs: 'https://developer.apple.com/account/resources/identifiers/list/serviceId',
        callbackPath: '/api/user/auth/apple/callback',
        fields: [
          { key: 'client_id', label: 'Services ID', type: 'text', required: true },
          { key: 'team_id', label: 'Team ID', type: 'text', required: true },
          { key: 'key_id', label: 'Key ID', type: 'text', required: true },
          { key: 'private_key', label: 'Private key (.p8 contents)', type: 'secret_textarea', required: true },
        ],
      },
      {
        id: 'oidc', name: 'Other (OpenID Connect)', description: 'Any OpenID Connect provider: Okta, Auth0, Microsoft Entra ID, Keycloak…',
        callbackPath: '/api/user/auth/oidc/callback',
        fields: [
          { key: 'display_name', label: 'Button label', type: 'text', required: true, public: true, placeholder: 'Sign in with Okta' },
          { key: 'issuer', label: 'Issuer URL', type: 'url', required: true },
          { key: 'client_id', label: 'Client ID', type: 'text', required: true },
          { key: 'client_secret', label: 'Client secret', type: 'secret', required: true },
        ],
      },
    ],
  },
  {
    id: 'email',
    name: 'Email',
    description: 'Sends order confirmations, password resets and other emails.',
    mode: 'single',
    providers: [
      {
        id: 'smtp', name: 'SMTP server', description: 'Gmail, Microsoft 365, Zoho, your host’s mail server…',
        fields: [
          { key: 'host', label: 'Host', type: 'text', required: true, placeholder: 'smtp.gmail.com' },
          { key: 'port', label: 'Port', type: 'number', required: true, default: 587 },
          { key: 'secure', label: 'Use SSL/TLS from the start (port 465)', type: 'boolean', default: false },
          { key: 'username', label: 'Username', type: 'text', required: true },
          { key: 'password', label: 'Password or app password', type: 'secret', required: true },
          { key: 'from_email', label: 'From address', type: 'email', required: true },
          { key: 'from_name', label: 'From name', type: 'text', default: 'EasyShop' },
        ],
      },
      {
        id: 'sendgrid', name: 'SendGrid', docs: 'https://app.sendgrid.com/settings/api_keys',
        fields: [
          { key: 'api_key', label: 'API key', type: 'secret', required: true },
          { key: 'from_email', label: 'From address', type: 'email', required: true },
          { key: 'from_name', label: 'From name', type: 'text', default: 'EasyShop' },
        ],
      },
      {
        id: 'ses', name: 'Amazon SES',
        fields: [
          { key: 'region', label: 'AWS region', type: 'text', required: true, placeholder: 'us-east-1' },
          { key: 'access_key_id', label: 'Access key ID', type: 'text', required: true },
          { key: 'secret_access_key', label: 'Secret access key', type: 'secret', required: true },
          { key: 'from_email', label: 'From address', type: 'email', required: true },
        ],
      },
      {
        id: 'mailgun', name: 'Mailgun',
        fields: [
          { key: 'api_key', label: 'API key', type: 'secret', required: true },
          { key: 'domain', label: 'Sending domain', type: 'text', required: true },
          { key: 'region', label: 'Region', type: 'select', default: 'us', options: [{ value: 'us', label: 'US' }, { value: 'eu', label: 'EU' }] },
          { key: 'from_email', label: 'From address', type: 'email', required: true },
        ],
      },
    ],
  },
  {
    id: 'sms',
    name: 'SMS',
    description: 'Text messages such as order updates and one-time codes.',
    mode: 'single',
    providers: [
      {
        id: 'twilio', name: 'Twilio',
        fields: [
          { key: 'account_sid', label: 'Account SID', type: 'text', required: true },
          { key: 'auth_token', label: 'Auth token', type: 'secret', required: true },
          { key: 'from_number', label: 'From number', type: 'text', required: true, placeholder: '+15551234567' },
        ],
      },
      {
        id: 'vonage', name: 'Vonage',
        fields: [
          { key: 'api_key', label: 'API key', type: 'text', required: true },
          { key: 'api_secret', label: 'API secret', type: 'secret', required: true },
          { key: 'from', label: 'Sender ID or number', type: 'text', required: true },
        ],
      },
      {
        id: 'plivo', name: 'Plivo',
        fields: [
          { key: 'auth_id', label: 'Auth ID', type: 'text', required: true },
          { key: 'auth_token', label: 'Auth token', type: 'secret', required: true },
          { key: 'from_number', label: 'From number', type: 'text', required: true },
        ],
      },
    ],
  },
  {
    id: 'shipping',
    name: 'Shipping & logistics',
    description: 'Carriers used for shipping rates, labels and tracking.',
    mode: 'multiple',
    providers: [
      ...['fedex', 'ups', 'dhl'].map((id) => ({
        id,
        name: { fedex: 'FedEx', ups: 'UPS', dhl: 'DHL Express' }[id],
        fields: [
          { key: 'api_key', label: 'API key / client ID', type: 'text', required: true },
          { key: 'api_secret', label: 'API secret', type: 'secret', required: true },
          { key: 'account_number', label: 'Account number', type: 'text', required: true },
          { key: 'sandbox', label: 'Use the test (sandbox) environment', type: 'boolean', default: true },
        ],
      })),
      {
        id: 'local', name: 'Local delivery', description: 'Your own delivery within a service area.',
        fields: [
          { key: 'base_fee', label: 'Base fee', type: 'number', default: 5 },
          { key: 'rate_per_km', label: 'Rate per km', type: 'number', default: 1 },
          { key: 'max_weight', label: 'Maximum weight (kg)', type: 'number', default: 25 },
          { key: 'service_area', label: 'Service area (postal codes, comma-separated)', type: 'textarea' },
        ],
      },
    ],
  },
  {
    id: 'ai',
    name: 'AI models',
    description: 'The model behind the shopping assistant chat and AI features.',
    mode: 'single',
    providers: [
      {
        id: 'anthropic', name: 'Anthropic Claude', docs: 'https://platform.claude.com/settings/keys',
        fields: [
          { key: 'api_key', label: 'API key', type: 'secret', required: true, placeholder: 'sk-ant-…' },
          { key: 'model', label: 'Model', type: 'select', required: true, default: 'claude-opus-5-5', options: CLAUDE_MODELS },
        ],
      },
      {
        id: 'openai', name: 'OpenAI', docs: 'https://platform.openai.com/api-keys',
        fields: [
          { key: 'api_key', label: 'API key', type: 'secret', required: true },
          { key: 'model', label: 'Model name', type: 'text', required: true, help: 'Exactly as listed in your OpenAI account' },
        ],
      },
      {
        id: 'gemini', name: 'Google Gemini', docs: 'https://aistudio.google.com/app/apikey',
        fields: [
          { key: 'api_key', label: 'API key', type: 'secret', required: true },
          { key: 'model', label: 'Model name', type: 'text', required: true },
        ],
      },
      {
        id: 'openai_compatible', name: 'Other (OpenAI-compatible API)', description: 'Azure OpenAI, OpenRouter, Together, Groq, a self-hosted Ollama or vLLM server…',
        fields: [
          { key: 'base_url', label: 'API base URL', type: 'url', required: true, placeholder: 'https://…/v1' },
          { key: 'api_key', label: 'API key', type: 'secret' },
          { key: 'model', label: 'Model name', type: 'text', required: true },
        ],
      },
    ],
  },
  {
    id: 'storage',
    name: 'File storage',
    description: 'Where uploaded product images and files are kept.',
    mode: 'single',
    providers: [
      { id: 'local', name: 'This server', description: 'Files stay on the application server.', fields: [] },
      {
        id: 's3', name: 'Amazon S3 (or S3-compatible)',
        fields: [
          { key: 'bucket', label: 'Bucket', type: 'text', required: true },
          { key: 'region', label: 'Region', type: 'text', required: true },
          { key: 'access_key_id', label: 'Access key ID', type: 'text', required: true },
          { key: 'secret_access_key', label: 'Secret access key', type: 'secret', required: true },
          { key: 'endpoint', label: 'Custom endpoint (optional)', type: 'url', help: 'For S3-compatible services such as MinIO or Wasabi' },
        ],
      },
      {
        id: 'r2', name: 'Cloudflare R2',
        fields: [
          { key: 'account_id', label: 'Account ID', type: 'text', required: true },
          { key: 'bucket', label: 'Bucket', type: 'text', required: true },
          { key: 'access_key_id', label: 'Access key ID', type: 'text', required: true },
          { key: 'secret_access_key', label: 'Secret access key', type: 'secret', required: true },
          { key: 'public_url', label: 'Public URL', type: 'url' },
        ],
      },
      {
        id: 'cloudinary', name: 'Cloudinary',
        fields: [
          { key: 'cloud_name', label: 'Cloud name', type: 'text', required: true },
          { key: 'api_key', label: 'API key', type: 'text', required: true },
          { key: 'api_secret', label: 'API secret', type: 'secret', required: true },
        ],
      },
    ],
  },
  {
    id: 'search',
    name: 'Product search',
    description: 'The engine behind the store’s search box.',
    mode: 'single',
    providers: [
      { id: 'database', name: 'Built-in (database)', description: 'No setup needed; fine for small catalogues.', fields: [] },
      {
        id: 'meilisearch', name: 'Meilisearch',
        fields: [
          { key: 'host', label: 'Host URL', type: 'url', required: true },
          { key: 'api_key', label: 'API key', type: 'secret' },
        ],
      },
      {
        id: 'elasticsearch', name: 'Elasticsearch',
        fields: [
          { key: 'node', label: 'Node URL', type: 'url', required: true },
          { key: 'api_key', label: 'API key', type: 'secret' },
        ],
      },
    ],
  },
];

const getCategory = (categoryId) => CATEGORIES.find((c) => c.id === categoryId) || null;

const getProviderDef = (categoryId, providerId) => {
  const category = getCategory(categoryId);
  return category ? category.providers.find((p) => p.id === providerId) || null : null;
};

const isSecretField = (field) => field.type === 'secret' || field.type === 'secret_textarea';

module.exports = { CATEGORIES, getCategory, getProviderDef, isSecretField, CLAUDE_MODELS };
