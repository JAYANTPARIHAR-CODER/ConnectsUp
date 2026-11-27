const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

// Ensure uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime'
]);

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB for video/images

/**
 * Parses multipart/form-data using pure Node.js Buffers without third-party frameworks.
 * @param {import('http').IncomingMessage} req 
 * @returns {Promise<{ fields: Record<string, string>, files: Array<{ fieldName: string, originalName: string, fileName: string, mimeType: string, size: number, url: string }> }>}
 */
function parseMultipart(req) {
  return new Promise((resolve, reject) => {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.includes('multipart/form-data')) {
      return reject(new Error('Content-Type must be multipart/form-data'));
    }

    const match = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
    if (!match) {
      return reject(new Error('Multipart boundary not found in Content-Type'));
    }

    const boundary = match[1] || match[2];
    const boundaryBuffer = Buffer.from(`--${boundary}`);
    const endBoundaryBuffer = Buffer.from(`--${boundary}--`);

    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_FILE_SIZE) {
        req.destroy();
        const err = new Error('File upload exceeds maximum limit of 50MB');
        err.statusCode = 413;
        return reject(err);
      }
      chunks.push(chunk);
    });

    req.on('error', (err) => reject(err));

    req.on('end', () => {
      try {
        const fullBuffer = Buffer.concat(chunks);
        const fields = {};
        const files = [];

        // Split by boundary
        let currentIndex = fullBuffer.indexOf(boundaryBuffer);
        if (currentIndex === -1) {
          return resolve({ fields, files });
        }

        while (currentIndex !== -1) {
          const nextIndex = fullBuffer.indexOf(boundaryBuffer, currentIndex + boundaryBuffer.length);
          if (nextIndex === -1) break;

          // Extract section between boundaries
          // Skip leading \r\n after boundary
          let sectionStart = currentIndex + boundaryBuffer.length;
          if (fullBuffer[sectionStart] === 13 && fullBuffer[sectionStart + 1] === 10) {
            sectionStart += 2;
          }

          // Exclude trailing \r\n before next boundary
          let sectionEnd = nextIndex;
          if (fullBuffer[sectionEnd - 2] === 13 && fullBuffer[sectionEnd - 1] === 10) {
            sectionEnd -= 2;
          }

          const section = fullBuffer.subarray(sectionStart, sectionEnd);

          // Find header/body separator \r\n\r\n (0x0d 0x0a 0x0d 0x0a)
          const headerEndPattern = Buffer.from('\r\n\r\n');
          const headerEndIndex = section.indexOf(headerEndPattern);

          if (headerEndIndex !== -1) {
            const rawHeaders = section.subarray(0, headerEndIndex).toString('utf8');
            const dataBuffer = section.subarray(headerEndIndex + 4);

            // Parse headers
            const headerLines = rawHeaders.split('\r\n');
            const headers = {};
            for (const line of headerLines) {
              const colonPos = line.indexOf(':');
              if (colonPos !== -1) {
                const key = line.slice(0, colonPos).trim().toLowerCase();
                const val = line.slice(colonPos + 1).trim();
                headers[key] = val;
              }
            }

            const disposition = headers['content-disposition'] || '';
            const nameMatch = disposition.match(/name="([^"]+)"/);
            const filenameMatch = disposition.match(/filename="([^"]+)"/);

            const fieldName = nameMatch ? nameMatch[1] : 'field';

            if (filenameMatch && filenameMatch[1]) {
              // It's a file
              const originalName = path.basename(filenameMatch[1]);
              const mimeType = (headers['content-type'] || 'application/octet-stream').split(';')[0].trim().toLowerCase();

              if (!ALLOWED_MIME_TYPES.has(mimeType)) {
                return reject(new Error(`File type ${mimeType} is not supported. Allowed types: jpg, png, webp, gif, mp4, webm`));
              }

              const ext = path.extname(originalName) || (mimeType.startsWith('video') ? '.mp4' : '.jpg');
              const sanitizedName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
              const targetPath = path.join(UPLOADS_DIR, sanitizedName);

              fs.writeFileSync(targetPath, dataBuffer);

              files.push({
                fieldName,
                originalName,
                fileName: sanitizedName,
                mimeType,
                size: dataBuffer.length,
                url: `/uploads/${sanitizedName}`,
              });
            } else {
              // It's a regular text field
              fields[fieldName] = dataBuffer.toString('utf8');
            }
          }

          currentIndex = nextIndex;
        }

        resolve({ fields, files });
      } catch (err) {
        reject(err);
      }
    });
  });
}

/**
 * Saves a base64 encoded file into the uploads directory.
 * Useful as alternative upload mechanism for client convenience.
 */
function saveBase64File(base64Data, originalName = 'upload') {
  const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
  let mimeType = 'image/jpeg';
  let buffer;

  if (matches && matches.length === 3) {
    mimeType = matches[1].toLowerCase();
    buffer = Buffer.from(matches[2], 'base64');
  } else {
    buffer = Buffer.from(base64Data, 'base64');
  }

  if (buffer.length > MAX_FILE_SIZE) {
    const err = new Error('File exceeds maximum limit of 50MB');
    err.statusCode = 413;
    throw err;
  }

  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new Error(`File type ${mimeType} is not supported.`);
  }

  let ext = path.extname(originalName);
  if (!ext || ext === '.') {
    if (mimeType.includes('png')) ext = '.png';
    else if (mimeType.includes('webp')) ext = '.webp';
    else if (mimeType.includes('gif')) ext = '.gif';
    else if (mimeType.includes('mp4')) ext = '.mp4';
    else if (mimeType.includes('webm')) ext = '.webm';
    else ext = '.jpg';
  }

  const sanitizedName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const targetPath = path.join(UPLOADS_DIR, sanitizedName);

  fs.writeFileSync(targetPath, buffer);

  return {
    originalName,
    fileName: sanitizedName,
    mimeType,
    size: buffer.length,
    url: `/uploads/${sanitizedName}`,
  };
}

module.exports = {
  parseMultipart,
  saveBase64File,
  UPLOADS_DIR,
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE,
};
