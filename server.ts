import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const UPLOAD_DIR = path.resolve(__dirname, 'uploads', 'videos');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

interface FirebaseAppletConfig {
  apiKey: string;
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

async function verifyFirebaseIdToken(authHeader: string | undefined): Promise<{ uid: string; email?: string; emailVerified?: boolean } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;

  const config = loadFirebaseConfig();
  if (!config?.apiKey) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(config.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return null;
    return {
      uid: user.localId,
      email: user.email,
      emailVerified: user.emailVerified,
    };
  } catch {
    return null;
  }
}

const ALLOWED_VIDEO_MIME_EXT: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/ogg': '.ogv',
  'video/x-m4v': '.m4v',
};

const EXT_TO_MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogv': 'video/ogg',
  '.m4v': 'video/mp4',
};

async function startServer() {
  const app = express();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Upload video binary stream (requires verified Firebase user ID token)
  app.post('/api/videos/upload', async (req, res) => {
    const verifiedUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!verifiedUser || !verifiedUser.emailVerified) {
      res.status(401).json({ error: 'กรุณาเข้าสู่ระบบด้วยบัญชีที่ยืนยันอีเมลแล้วก่อนอัปโหลดวิดีโอ' });
      return;
    }

    const rawContentType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const ext = ALLOWED_VIDEO_MIME_EXT[rawContentType];
    if (!ext) {
      res.status(400).json({ error: 'รองรับเฉพาะไฟล์วิดีโอ MP4, WebM, MOV, M4V หรือ OGV เท่านั้น' });
      return;
    }

    const maxBytes = 150 * 1024 * 1024; // 150 MB
    const contentLength = Number(req.headers['content-length'] || 0);
    if (contentLength > maxBytes) {
      res.status(413).json({ error: 'ขนาดไฟล์วิดีโอต้องไม่เกิน 150 MB' });
      return;
    }

    const storedName = `ic_video_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    const destPath = path.join(UPLOAD_DIR, storedName);
    const writeStream = fs.createWriteStream(destPath);

    let receivedBytes = 0;
    let aborted = false;

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      receivedBytes += chunk.length;
      if (receivedBytes > maxBytes) {
        aborted = true;
        writeStream.destroy();
        fs.unlink(destPath, () => {});
        if (!res.headersSent) {
          res.status(413).json({ error: 'ขนาดไฟล์วิดีโอเกิน 150 MB' });
        }
        req.destroy();
      }
    });

    req.pipe(writeStream);

    writeStream.on('finish', () => {
      if (aborted) return;
      res.json({
        videoUrl: `/api/videos/${storedName}`,
        fileName: storedName,
        fileSizeBytes: receivedBytes,
        mimeType: rawContentType,
      });
    });

    writeStream.on('error', () => {
      if (aborted) return;
      aborted = true;
      fs.unlink(destPath, () => {});
      if (!res.headersSent) {
        res.status(500).json({ error: 'ไม่สามารถบันทึกไฟล์วิดีโอได้' });
      }
    });
  });

  // Stream video with HTTP Range support for smooth HTML5 seeking & playback
  app.get('/api/videos/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename);
    if (!/^[a-zA-Z0-9_.\-]+$/.test(safeName)) {
      res.status(400).json({ error: 'ชื่อไฟล์ไม่ถูกต้อง' });
      return;
    }
    const filePath = path.join(UPLOAD_DIR, safeName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'ไม่พบไฟล์วิดีโอ' });
      return;
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const ext = path.extname(safeName).toLowerCase();
    const contentType = EXT_TO_MIME[ext] || 'video/mp4';
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      if (isNaN(start) || isNaN(end) || start >= fileSize || end >= fileSize || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Accept-Ranges': 'bytes',
        'Content-Type': contentType,
      });
      fs.createReadStream(filePath).pipe(res);
    }
  });

  // Delete stored video file
  app.delete('/api/videos/:filename', async (req, res) => {
    const verifiedUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!verifiedUser || !verifiedUser.emailVerified) {
      res.status(401).json({ error: 'ไม่มีสิทธิ์ลบไฟล์วิดีโอ' });
      return;
    }
    const safeName = path.basename(req.params.filename);
    if (!/^[a-zA-Z0-9_.\-]+$/.test(safeName)) {
      res.status(400).json({ error: 'ชื่อไฟล์ไม่ถูกต้อง' });
      return;
    }
    const filePath = path.join(UPLOAD_DIR, safeName);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
