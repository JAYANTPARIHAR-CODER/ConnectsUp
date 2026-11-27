const { parseMultipart, saveBase64File } = require('../utils/multipartParser');
const { parseJsonBody, sendJson, sendError } = require('../utils/bodyParser');
const { requireAuth } = require('../middleware/auth');

function registerUploadRoutes(router) {
  // POST /api/upload - Handle file upload (images and short videos)
  router.post('/api/upload', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const contentType = req.headers['content-type'] || '';

    try {
      if (contentType.includes('multipart/form-data')) {
        const { files } = await parseMultipart(req);
        if (!files || files.length === 0) {
          return sendError(res, 400, 'No valid file uploaded');
        }

        // Return single file object if one, or array if multiple
        return sendJson(res, 201, {
          success: true,
          file: files[0],
          files: files,
        });
      } else if (contentType.includes('application/json')) {
        const body = await parseJsonBody(req);
        const { fileData, fileName } = body;

        if (!fileData) {
          return sendError(res, 400, 'fileData (base64 string) is required');
        }

        const saved = saveBase64File(fileData, fileName || 'upload');
        return sendJson(res, 201, {
          success: true,
          file: saved,
          files: [saved],
        });
      } else {
        return sendError(res, 400, 'Content-Type must be multipart/form-data or application/json');
      }
    } catch (err) {
      console.error('[Upload Error]:', err);
      const statusCode = err.statusCode || 400;
      return sendError(res, statusCode, err.message);
    }
  });
}

module.exports = { registerUploadRoutes };
