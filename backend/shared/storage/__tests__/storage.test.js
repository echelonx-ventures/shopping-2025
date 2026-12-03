/**
 * Storage Provider Tests
 *
 * Tests for the storage provider interface and implementations.
 * Run with: npm test --workspace=@easyshop/storage
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

// Mock implementations for testing without external dependencies
jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn().mockImplementation(() => ({
    send: jest.fn(),
    destroy: jest.fn(),
  })),
  PutObjectCommand: jest.fn(),
  GetObjectCommand: jest.fn(),
  DeleteObjectCommand: jest.fn(),
  DeleteObjectsCommand: jest.fn(),
  HeadObjectCommand: jest.fn(),
  CopyObjectCommand: jest.fn(),
  ListObjectsV2Command: jest.fn(),
  CreateMultipartUploadCommand: jest.fn(),
  UploadPartCommand: jest.fn(),
  CompleteMultipartUploadCommand: jest.fn(),
  AbortMultipartUploadCommand: jest.fn(),
}));

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn().mockResolvedValue('https://signed-url.example.com'),
}));

jest.mock('@aws-sdk/credential-provider-env', () => ({
  fromEnv: jest.fn(),
}));

jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      upload: jest.fn(),
      destroy: jest.fn(),
      upload_stream: jest.fn(),
    },
    api: {
      resource: jest.fn(),
      delete_resources: jest.fn(),
      resources: jest.fn(),
      ping: jest.fn(),
    },
    utils: {
      api_sign_request: jest.fn(),
      url: jest.fn(),
      private_download_url: jest.fn(),
    },
  },
}));

describe('StorageProviderInterface', () => {
  let StorageProviderInterface;

  beforeEach(() => {
    jest.resetModules();
    StorageProviderInterface = require('../StorageProviderInterface');
  });

  test('should be an abstract class with required methods', () => {
    const provider = new StorageProviderInterface();

    // All async methods should throw "must be implemented by subclass"
    const asyncMethods = [
      'initialize',
      'upload',
      'download',
      'delete',
      'deleteMultiple',
      'getSignedUrl',
      'exists',
      'getMetadata',
      'copy',
      'list',
      'createMultipartUpload',
      'uploadPart',
      'completeMultipartUpload',
      'abortMultipartUpload',
      'healthCheck',
      'shutdown',
    ];

    for (const method of asyncMethods) {
      expect(() => provider[method]()).rejects.toThrow(`must be implemented by subclass`);
    }

    // Sync methods throw different messages
    expect(() => provider.getProviderName()).toThrow('getProviderName() must be implemented by subclass');
    expect(() => provider.getConfig()).toThrow('getConfig() must be implemented by subclass');
  });
});

describe('LocalStorageProvider', () => {
  let LocalStorageProvider;
  let provider;
  let tempDir;

  beforeEach(async () => {
    jest.resetModules();
    LocalStorageProvider = require('../LocalStorageProvider');
    provider = new LocalStorageProvider();

    // Create a temporary directory for testing
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'easyshop-storage-test-'));

    await provider.initialize({
      basePath: tempDir,
      publicUrl: 'http://localhost:3000/uploads',
      createDirectories: true,
      maxFileSize: 10 * 1024 * 1024, // 10MB
    });
  });

  afterEach(async () => {
    await provider.shutdown();
    // Clean up temp directory
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (e) {
      // Ignore cleanup errors
    }
  });

  test('should initialize correctly', () => {
    expect(provider.isInitialized).toBe(true);
    expect(provider.getProviderName()).toBe('local');
    expect(provider.getConfig().basePath).toBe(tempDir);
  });

  test('should upload a buffer', async () => {
    const content = Buffer.from('Hello, World!');
    const result = await provider.upload({
      key: 'test/hello.txt',
      body: content,
      contentType: 'text/plain',
    });

    expect(result.success).toBe(true);
    expect(result.key).toBe('test/hello.txt');
    expect(result.contentLength).toBe(content.length);
    expect(result.url).toContain('test/hello.txt');
  });

  test('should upload a string', async () => {
    const content = 'Hello, World!';
    const result = await provider.upload({
      key: 'test/hello-string.txt',
      body: content,
      contentType: 'text/plain',
    });

    expect(result.success).toBe(true);
    expect(result.contentLength).toBe(Buffer.byteLength(content));
  });

  test('should download a file', async () => {
    const content = Buffer.from('Download test content');
    await provider.upload({
      key: 'test/download.txt',
      body: content,
      contentType: 'text/plain',
    });

    const result = await provider.download({ key: 'test/download.txt' });

    expect(result.success).toBe(true);
    expect(result.body.toString()).toBe(content.toString());
    expect(result.contentLength).toBe(content.length);
  });

  test('should return not found for non-existent file', async () => {
    const result = await provider.download({ key: 'test/nonexistent.txt' });
    expect(result.success).toBe(false);
    expect(result.error).toBe('File not found');
  });

  test('should delete a file', async () => {
    await provider.upload({
      key: 'test/to-delete.txt',
      body: Buffer.from('delete me'),
    });

    const deleted = await provider.delete({ key: 'test/to-delete.txt' });
    expect(deleted).toBe(true);

    const exists = await provider.exists({ key: 'test/to-delete.txt' });
    expect(exists).toBe(false);
  });

  test('should delete multiple files', async () => {
    await provider.upload({ key: 'test/multi1.txt', body: Buffer.from('1') });
    await provider.upload({ key: 'test/multi2.txt', body: Buffer.from('2') });
    await provider.upload({ key: 'test/multi3.txt', body: Buffer.from('3') });

    const result = await provider.deleteMultiple({
      keys: ['test/multi1.txt', 'test/multi2.txt', 'test/nonexistent.txt'],
    });

    expect(result.deleted).toContain('test/multi1.txt');
    expect(result.deleted).toContain('test/multi2.txt');
    expect(result.failed.length).toBe(1);
    expect(result.failed[0].key).toBe('test/nonexistent.txt');
  });

  test('should check if file exists', async () => {
    await provider.upload({ key: 'test/exists.txt', body: Buffer.from('exists') });

    const exists = await provider.exists({ key: 'test/exists.txt' });
    const notExists = await provider.exists({ key: 'test/not-exists.txt' });

    expect(exists).toBe(true);
    expect(notExists).toBe(false);
  });

  test('should get file metadata', async () => {
    const content = Buffer.from('metadata test');
    await provider.upload({
      key: 'test/metadata.txt',
      body: content,
      contentType: 'text/plain',
      metadata: { author: 'test', version: '1.0' },
    });

    const metadata = await provider.getMetadata({ key: 'test/metadata.txt' });

    expect(metadata.success).toBe(true);
    expect(metadata.contentLength).toBe(content.length);
    expect(metadata.metadata).toEqual({ author: 'test', version: '1.0' });
  });

  test('should copy a file', async () => {
    await provider.upload({
      key: 'test/source.txt',
      body: Buffer.from('source content'),
    });

    const result = await provider.copy({
      sourceKey: 'test/source.txt',
      destinationKey: 'test/destination.txt',
    });

    expect(result.success).toBe(true);
    expect(result.destinationKey).toBe('test/destination.txt');

    const destExists = await provider.exists({ key: 'test/destination.txt' });
    expect(destExists).toBe(true);
  });

  test('should list files', async () => {
    await provider.upload({ key: 'test/list/a.txt', body: Buffer.from('a') });
    await provider.upload({ key: 'test/list/b.txt', body: Buffer.from('b') });
    await provider.upload({ key: 'test/list/sub/c.txt', body: Buffer.from('c') });

    const result = await provider.list({ prefix: 'test/list', maxKeys: 10 });

    expect(result.success).toBe(true);
    expect(result.files.length).toBe(3);
    expect(result.files.map(f => f.key).sort()).toEqual([
      'test/list/a.txt',
      'test/list/b.txt',
      'test/list/sub/c.txt',
    ]);
  });

  test('should handle multipart upload', async () => {
    // Create multipart upload
    const createResult = await provider.createMultipartUpload({
      key: 'test/multipart.txt',
      contentType: 'text/plain',
    });

    expect(createResult.success).toBe(true);
    expect(createResult.uploadId).toBeDefined();

    const uploadId = createResult.uploadId;

    // Upload parts
    await provider.uploadPart({
      key: 'test/multipart.txt',
      uploadId,
      partNumber: 1,
      body: Buffer.from('Part 1 content'),
    });

    await provider.uploadPart({
      key: 'test/multipart.txt',
      uploadId,
      partNumber: 2,
      body: Buffer.from('Part 2 content'),
    });

    // Complete multipart upload
    const completeResult = await provider.completeMultipartUpload({
      key: 'test/multipart.txt',
      uploadId,
      parts: [
        { partNumber: 1, eTag: 'etag1' },
        { partNumber: 2, eTag: 'etag2' },
      ],
    });

    expect(completeResult.success).toBe(true);
    expect(completeResult.key).toBe('test/multipart.txt');

    // Verify file content
    const downloadResult = await provider.download({ key: 'test/multipart.txt' });
    expect(downloadResult.body.toString()).toBe('Part 1 contentPart 2 content');
  });

  test('should abort multipart upload', async () => {
    const createResult = await provider.createMultipartUpload({
      key: 'test/abort.txt',
    });

    const abortResult = await provider.abortMultipartUpload({
      key: 'test/abort.txt',
      uploadId: createResult.uploadId,
    });

    expect(abortResult.success).toBe(true);

    // Verify temp files cleaned up
    const multipartTempDir = path.join(tempDir, '.multipart', createResult.uploadId);
    const exists = fs.existsSync(multipartTempDir);
    expect(exists).toBe(false);
  });

  test('should generate signed URL', async () => {
    const url = await provider.getSignedUrl({
      key: 'test/signed.txt',
      expiresIn: 3600,
      operation: 'getObject',
    });

    expect(url).toContain('test/signed.txt');
  });

  test('should health check', async () => {
    const health = await provider.healthCheck();

    expect(health.status).toBe('healthy');
    expect(health.provider).toBe('local');
    expect(health.connected).toBe(true);
    expect(health.basePath).toBe(tempDir);
  });

  test('should validate file size', async () => {
    const largeContent = Buffer.alloc(11 * 1024 * 1024); // 11MB > 10MB limit

    await expect(provider.upload({
      key: 'test/large.txt',
      body: largeContent,
    })).rejects.toThrow('exceeds maximum allowed size');
  });

  test('should validate MIME type', async () => {
    const providerWithMimeCheck = new LocalStorageProvider();
    await providerWithMimeCheck.initialize({
      basePath: tempDir + '-mime',
      allowedMimeTypes: ['text/plain', 'image/png'],
    });

    await expect(providerWithMimeCheck.upload({
      key: 'test/bad.exe',
      body: Buffer.from('bad'),
      contentType: 'application/x-msdownload',
    })).rejects.toThrow('MIME type application/x-msdownload is not allowed');

    await providerWithMimeCheck.shutdown();
  });

  test('should prevent directory traversal', async () => {
    // Attempt to upload with path traversal
    await expect(provider.upload({
      key: '../../../etc/passwd',
      body: Buffer.from('malicious'),
    })).resolves.toBeDefined();

    // File should be stored within basePath (traversal should be neutralized)
    const uploadedFiles = fs.readdirSync(tempDir, { recursive: true });
    expect(uploadedFiles.length).toBeGreaterThan(0);

    // Check that the file was saved somewhere under tempDir
    const allFiles = [];
    function collectFiles(dir, prefix = '') {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isFile() && !entry.name.endsWith('.meta')) {
          allFiles.push(prefix + entry.name);
        } else if (entry.isDirectory()) {
          collectFiles(fullPath, prefix + entry.name + '/');
        }
      }
    }
    collectFiles(tempDir);

    // Should have at least one file
    expect(allFiles.length).toBeGreaterThan(0);
  });
});

describe('StorageProviderFactory', () => {
  let StorageProviderFactoryClass;
  let factory;

  beforeEach(() => {
    jest.resetModules();
    StorageProviderFactoryClass = require('../StorageProviderFactory');
    factory = new StorageProviderFactoryClass();
  });

  test('should create LocalStorageProvider', async () => {
    const provider = await factory.createProvider('local', {
      basePath: '/tmp/test-factory',
    });

    expect(provider).toBeDefined();
    expect(provider.getProviderName()).toBe('local');
  });

  test('should throw for unknown provider type', async () => {
    await expect(factory.createProvider('unknown', {})).rejects.toThrow('Unknown storage provider type');
  });

  test('should cache providers', async () => {
    const provider1 = await factory.getProvider('local', { basePath: '/tmp/cache-test' });
    const provider2 = await factory.getProvider('local', { basePath: '/tmp/cache-test' });

    expect(provider1).toBe(provider2);
  });

  test('should set and get default provider', async () => {
    const provider = await factory.createProvider('local', { basePath: '/tmp/default-test' });
    factory.setDefaultProvider(provider);

    expect(factory.getDefaultProvider()).toBe(provider);
  });

  test('should clear cache', async () => {
    await factory.getProvider('local', { basePath: '/tmp/clear-test' });
    expect(factory.getCachedProviders().size).toBeGreaterThan(0);

    factory.clearCache();
    expect(factory.getCachedProviders().size).toBe(0);
  });

  test('should get available types', async () => {
    const types = await factory.getAvailableTypes();
    expect(types).toContain('local');
    expect(types).toContain('s3');
    expect(types).toContain('r2');
    expect(types).toContain('cloudinary');
  });
});

// Integration test helpers
describe('Storage Module Exports', () => {
  test('should export all required classes and functions', () => {
    const storage = require('../index');

    expect(storage.StorageProviderInterface).toBeDefined();
    expect(storage.S3StorageProvider).toBeDefined();
    expect(storage.R2StorageProvider).toBeDefined();
    expect(storage.CloudinaryStorageProvider).toBeDefined();
    expect(storage.LocalStorageProvider).toBeDefined();
    expect(storage.StorageProviderFactory).toBeDefined();
    expect(typeof storage.createFromEnv).toBe('function');
    expect(typeof storage.createProvider).toBe('function');
    expect(typeof storage.getDefaultProvider).toBe('function');
    expect(typeof storage.upload).toBe('function');
    expect(typeof storage.download).toBe('function');
    expect(typeof storage.delete).toBe('function');
    expect(typeof storage.getSignedUrl).toBe('function');
    expect(typeof storage.exists).toBe('function');
    expect(typeof storage.getMetadata).toBe('function');
  });
});