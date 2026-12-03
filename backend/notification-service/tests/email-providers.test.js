/**
 * Email Providers Tests
 */

const EmailProviderFactory = require('../src/email-providers/EmailProviderFactory');
const SendGridProvider = require('../src/email-providers/SendGridProvider');
const SESProvider = require('../src/email-providers/SESProvider');
const MailgunProvider = require('../src/email-providers/MailgunProvider');
const SMTPProvider = require('../src/email-providers/SMTPProvider');
const { EmailProviderManager } = require('../src/email-providers/EmailProviderManager');

// Mock the external dependencies
jest.mock('@sendgrid/mail', () => ({
  setApiKey: jest.fn(),
  send: jest.fn().mockResolvedValue([
    {
      statusCode: 202,
      headers: { 'x-message-id': 'sendgrid-test-id' }
    }
  ])
}));

// Mock AWS SDK client-ses with proper command structure
const mockSesSend = jest.fn().mockResolvedValue({
  MessageId: 'ses-test-id',
  $metadata: { requestId: 'request-id' }
});

jest.mock('@aws-sdk/client-ses', () => ({
  SESClient: jest.fn().mockImplementation(() => ({
    send: mockSesSend
  })),
  SendEmailCommand: jest.fn().mockImplementation(function(input) {
    this.input = input;
  }),
  SendRawEmailCommand: jest.fn().mockImplementation(function(input) {
    this.input = input;
  }),
  GetSendQuotaCommand: jest.fn()
}));

jest.mock('mailgun.js', () => ({
  Mailgun: jest.fn().mockImplementation(() => ({
    client: jest.fn().mockImplementation(() => ({
      messages: {
        create: jest.fn().mockResolvedValue({ id: 'mailgun-test-id', message: 'Queued' })
      },
      domains: {
        get: jest.fn().mockResolvedValue({ name: 'test.com' })
      }
    }))
  }))
}));

const mockSmtpSendMail = jest.fn().mockResolvedValue({
  messageId: 'smtp-test-id',
  response: '250 OK',
  accepted: ['test@example.com'],
  rejected: []
});

const mockSmtpVerify = jest.fn().mockResolvedValue(true);
const mockSmtpClose = jest.fn();

const mockTransporter = {
  sendMail: mockSmtpSendMail,
  verify: mockSmtpVerify,
  close: mockSmtpClose
};

jest.mock('nodemailer', () => ({
  createTransport: jest.fn().mockImplementation(() => mockTransporter),
  createTransporter: jest.fn().mockImplementation(() => mockTransporter)
}));

jest.mock('form-data', () => {
  return jest.fn().mockImplementation(() => ({
    append: jest.fn(),
    getHeaders: jest.fn()
  }));
});

describe('Email Providers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('EmailProviderFactory', () => {
    it('should return supported providers list', () => {
      const providers = EmailProviderFactory.getSupportedProviders();
      expect(providers).toEqual(['sendgrid', 'ses', 'mailgun', 'smtp']);
    });

    it('should validate provider types', () => {
      expect(EmailProviderFactory.isValidProvider('sendgrid')).toBe(true);
      expect(EmailProviderFactory.isValidProvider('ses')).toBe(true);
      expect(EmailProviderFactory.isValidProvider('mailgun')).toBe(true);
      expect(EmailProviderFactory.isValidProvider('smtp')).toBe(true);
      expect(EmailProviderFactory.isValidProvider('invalid')).toBe(false);
    });

    it('should create SendGrid provider', () => {
      const provider = EmailProviderFactory.createProvider('sendgrid', { apiKey: 'SG.test' });
      expect(provider).toBeInstanceOf(SendGridProvider);
      expect(provider.getProviderName()).toBe('SendGrid');
    });

    it('should create SES provider', () => {
      const provider = EmailProviderFactory.createProvider('ses', {
        accessKeyId: 'test',
        secretAccessKey: 'test'
      });
      expect(provider).toBeInstanceOf(SESProvider);
      expect(provider.getProviderName()).toBe('AWS SES');
    });

    it('should create Mailgun provider', () => {
      const provider = EmailProviderFactory.createProvider('mailgun', {
        apiKey: 'test',
        domain: 'test.com'
      });
      expect(provider).toBeInstanceOf(MailgunProvider);
      expect(provider.getProviderName()).toBe('Mailgun');
    });

    it('should create SMTP provider', () => {
      const provider = EmailProviderFactory.createProvider('smtp', {
        host: 'smtp.test.com'
      });
      expect(provider).toBeInstanceOf(SMTPProvider);
      expect(provider.getProviderName()).toBe('SMTP');
    });

    it('should throw error for unknown provider', () => {
      expect(() => {
        EmailProviderFactory.createProvider('unknown');
      }).toThrow('Unknown email provider type: unknown');
    });
  });

  describe('SendGridProvider', () => {
    let provider;

    beforeEach(() => {
      provider = new SendGridProvider({ apiKey: 'SG.test-key', defaultFrom: 'test@example.com' });
    });

    it('should initialize with config', () => {
      expect(provider.apiKey).toBe('SG.test-key');
      expect(provider.defaultFrom).toBe('test@example.com');
    });

    it('should send email successfully', async () => {
      const result = await provider.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>',
        text: 'Test Text'
      });

      expect(result.success).toBe(true);
      expect(result.messageId).toBe('sendgrid-test-id');
      expect(result.provider).toBe('sendgrid');
    });

    it('should fail with missing to', async () => {
      const result = await provider.sendEmail({
        subject: 'Test Subject',
        html: '<p>Test HTML</p>'
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Recipient (to) is required');
    });

    it('should fail with missing subject', async () => {
      const result = await provider.sendEmail({
        to: 'recipient@example.com',
        html: '<p>Test HTML</p>'
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Subject is required');
    });

    it('should fail with missing content', async () => {
      const result = await provider.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject'
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Either html or text content is required');
    });

    it('should validate config', async () => {
      const result = await provider.validateConfig();
      expect(result.valid).toBe(true);
    });

    it('should reject invalid API key', async () => {
      provider.apiKey = 'invalid';
      const result = await provider.validateConfig();
      expect(result.valid).toBe(false);
    });
  });

  describe('SESProvider', () => {
    let provider;

    beforeEach(() => {
      provider = new SESProvider({
        accessKeyId: 'test-key',
        secretAccessKey: 'test-secret',
        region: 'us-east-1',
        defaultFrom: 'test@example.com'
      });
      // Reset mocks
      mockSesSend.mockClear();
      mockSesSend.mockResolvedValue({
        MessageId: 'ses-test-id',
        $metadata: { requestId: 'request-id' }
      });
    });

    it('should initialize with config', () => {
      expect(provider.accessKeyId).toBe('test-key');
      expect(provider.secretAccessKey).toBe('test-secret');
      expect(provider.region).toBe('us-east-1');
    });

    it('should send email successfully', async () => {
      const result = await provider.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>',
        text: 'Test Text'
      });

      expect(result.success).toBe(true);
      expect(result.messageId).toBe('ses-test-id');
      expect(result.provider).toBe('ses');
    });

    it('should fail with missing credentials during initialization', async () => {
      const providerNoCreds = new SESProvider({});

      await expect(providerNoCreds.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>'
      })).rejects.toThrow('AWS credentials are required');
    });

    it('should return error when from email is missing', async () => {
      const providerNoFrom = new SESProvider({
        accessKeyId: 'test-key',
        secretAccessKey: 'test-secret'
        // no defaultFrom
      });

      const result = await providerNoFrom.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>'
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Sender email (from) is required');
    });
  });

  describe('MailgunProvider', () => {
    let provider;

    beforeEach(() => {
      provider = new MailgunProvider({
        apiKey: 'test-key',
        domain: 'test.com',
        defaultFrom: 'test@example.com'
      });
    });

    it('should initialize with config', () => {
      expect(provider.apiKey).toBe('test-key');
      expect(provider.domain).toBe('test.com');
    });

    it('should send email successfully', async () => {
      const result = await provider.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>',
        text: 'Test Text'
      });

      expect(result.success).toBe(true);
      expect(result.messageId).toBe('mailgun-test-id');
      expect(result.provider).toBe('mailgun');
    });

    it('should fail with missing domain during initialization', async () => {
      const providerNoDomain = new MailgunProvider({ apiKey: 'test-key' });

      await expect(providerNoDomain.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>'
      })).rejects.toThrow('Mailgun domain is required');
    });

    it('should return error when from email is missing', async () => {
      const providerNoFrom = new MailgunProvider({
        apiKey: 'test-key',
        domain: 'test.com'
        // no defaultFrom
      });

      const result = await providerNoFrom.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>'
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Sender email (from) is required');
    });
  });

  describe('SMTPProvider', () => {
    let provider;

    beforeEach(() => {
      provider = new SMTPProvider({
        host: 'smtp.test.com',
        port: 587,
        secure: false,
        auth: { user: 'test', pass: 'pass' },
        defaultFrom: 'test@example.com'
      });
      // Reset mocks
      mockSmtpSendMail.mockClear();
      mockSmtpSendMail.mockResolvedValue({
        messageId: 'smtp-test-id',
        response: '250 OK',
        accepted: ['test@example.com'],
        rejected: []
      });
      mockSmtpVerify.mockClear();
      mockSmtpVerify.mockResolvedValue(true);
      mockSmtpClose.mockClear();
    });

    it('should initialize with config', () => {
      expect(provider.host).toBe('smtp.test.com');
      expect(provider.port).toBe(587);
    });

    it('should send email successfully', async () => {
      const result = await provider.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>',
        text: 'Test Text'
      });

      expect(result.success).toBe(true);
      expect(result.messageId).toBe('smtp-test-id');
      expect(result.provider).toBe('smtp');
    });

    it('should fail with missing host during initialization', async () => {
      const providerNoHost = new SMTPProvider({});

      await expect(providerNoHost.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>'
      })).rejects.toThrow('SMTP host is required');
    });

    it('should return error when from email is missing', async () => {
      const providerNoFrom = new SMTPProvider({
        host: 'smtp.test.com',
        auth: { user: 'test', pass: 'pass' }
        // no defaultFrom
      });

      const result = await providerNoFrom.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>'
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Sender email (from) is required');
    });

    it('should close connection', async () => {
      // Initialize the provider first by sending an email
      await provider.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>'
      });
      await provider.close();
      expect(provider._initialized).toBe(false);
      expect(mockSmtpClose).toHaveBeenCalled();
    });
  });

  describe('EmailProviderManager', () => {
    let manager;

    beforeEach(() => {
      manager = new EmailProviderManager();
      // Reset SMTP mocks
      mockSmtpSendMail.mockClear();
      mockSmtpSendMail.mockResolvedValue({
        messageId: 'smtp-test-id',
        response: '250 OK',
        accepted: ['test@example.com'],
        rejected: []
      });
      mockSmtpVerify.mockClear();
      mockSmtpVerify.mockResolvedValue(true);
    });

    it('should initialize with primary provider', async () => {
      await manager.initialize({
        primary: 'smtp',
        primaryConfig: { host: 'smtp.test.com', auth: { user: 'test', pass: 'pass' }, defaultFrom: 'test@example.com' }
      });

      expect(manager.primaryProvider).toBeDefined();
      expect(manager._initialized).toBe(true);
    });

    it('should add fallback providers', async () => {
      await manager.initialize({
        primary: 'smtp',
        primaryConfig: { host: 'smtp.test.com', auth: { user: 'test', pass: 'pass' }, defaultFrom: 'test@example.com' },
        fallbacks: [
          { type: 'sendgrid', config: { apiKey: 'SG.test', defaultFrom: 'test@example.com' } }
        ]
      });

      expect(manager.fallbackProviders.length).toBe(1);
    });

    it('should send email via primary provider', async () => {
      await manager.initialize({
        primary: 'smtp',
        primaryConfig: { host: 'smtp.test.com', auth: { user: 'test', pass: 'pass' }, defaultFrom: 'test@example.com' }
      });

      const result = await manager.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>'
      });

      expect(result.success).toBe(true);
      expect(result.fallback).toBe(false);
    });

    it('should fallback to secondary provider when primary fails', async () => {
      // Make primary fail
      mockSmtpSendMail.mockRejectedValueOnce(new Error('SMTP connection failed'));

      await manager.initialize({
        primary: 'smtp',
        primaryConfig: { host: 'smtp.test.com', auth: { user: 'test', pass: 'pass' }, defaultFrom: 'test@example.com' },
        fallbacks: [
          { type: 'sendgrid', config: { apiKey: 'SG.test', defaultFrom: 'test@example.com' } }
        ]
      });

      const result = await manager.sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test HTML</p>'
      });

      // Should succeed via fallback (sendgrid)
      expect(result.success).toBe(true);
      expect(result.fallback).toBe(true);
      expect(result.provider).toBe('SendGrid');
    });

    it('should validate all providers', async () => {
      await manager.initialize({
        primary: 'smtp',
        primaryConfig: { host: 'smtp.test.com', auth: { user: 'test', pass: 'pass' }, defaultFrom: 'test@example.com' }
      });

      const results = await manager.validateAll();
      expect(results.primary).toBeDefined();
    });

    it('should get status', async () => {
      await manager.initialize({
        primary: 'smtp',
        primaryConfig: { host: 'smtp.test.com', auth: { user: 'test', pass: 'pass' }, defaultFrom: 'test@example.com' }
      });

      const status = manager.getStatus();
      expect(status.primary).toBeDefined();
      expect(status.primary.isPrimary).toBe(true);
    });
  });
});