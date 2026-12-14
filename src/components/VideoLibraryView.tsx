import React, { useMemo, useRef, useState } from 'react';
import { Film, Play, Trash2, UploadCloud, Video } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useIpcData } from '../context/IpcDataContext';
import {
  DEPARTMENTS,
  TrainingVideo,
  VIDEO_CATEGORIES,
  VideoCategory,
} from '../types/ipc';

interface VideoLibraryViewProps {
  onPlayVideo: (video: TrainingVideo) => void;
}

export function VideoLibraryView({ onPlayVideo }: VideoLibraryViewProps) {
  const { user, effectiveRole, profile } = useAuth();
  const { videos, createTrainingVideo, deleteTrainingVideo } = useIpcData();

  const canUpload = effectiveRole === 'icwn' || effectiveRole === 'icn';
  const canDeleteAny = effectiveRole === 'icn';

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<VideoCategory>('5 Moment การล้างมือ');
  const [department, setDepartment] = useState<string>(profile?.department || 'ทุกหน่วยงาน');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [catFilter, setCatFilter] = useState<'ALL' | VideoCategory>('ALL');

  const filteredVideos = useMemo(() => {
    if (catFilter === 'ALL') return videos;
    return videos.filter((v) => v.category === catFilter);
  }, [videos, catFilter]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setFeedback(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!file.type.startsWith('video/')) {
      setFeedback({ type: 'err', text: 'กรุณาเลือกไฟล์วิดีโอเท่านั้น (MP4, WebM, MOV)' });
      return;
    }
    if (file.size > 150 * 1024 * 1024) {
      setFeedback({ type: 'err', text: 'ขนาดไฟล์วิดีโอต้องไม่เกิน 150 MB' });
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUpload || !user || !selectedFile) return;
    setFeedback(null);
    setUploading(true);
    setUploadProgress(0);

    try {
      const idToken = await user.getIdToken();
      const uploadedMeta = await new Promise<{
        videoUrl: string;
        fileName: string;
        fileSizeBytes: number;
        mimeType: string;
      }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/videos/upload');
        xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
        xhr.setRequestHeader('Content-Type', selectedFile.type || 'video/mp4');

        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              resolve(JSON.parse(xhr.responseText));
            } catch {
              reject(new Error('รูปแบบผลลัพธ์จากเซิร์ฟเวอร์ไม่ถูกต้อง'));
            }
          } else {
            try {
              const errObj = JSON.parse(xhr.responseText);
              reject(new Error(errObj.error || 'อัปโหลดวิดีโอไม่สำเร็จ'));
            } catch {
              reject(new Error(`อัปโหลดวิดีโอไม่สำเร็จ (${xhr.status})`));
            }
          }
        };

        xhr.onerror = () => reject(new Error('การเชื่อมต่อเซิร์ฟเวอร์ขัดข้อง'));
        xhr.send(selectedFile);
      });

      await createTrainingVideo({
        title: title.trim() || selectedFile.name,
        description,
        category,
        department,
        videoUrl: uploadedMeta.videoUrl,
        fileName: uploadedMeta.fileName,
        fileSizeBytes: uploadedMeta.fileSizeBytes,
        mimeType: uploadedMeta.mimeType,
      });

      setSelectedFile(null);
      setTitle('');
      setDescription('');
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFeedback({
        type: 'ok',
        text: 'อัปโหลดและบันทึกวิดีโอเข้าสู่คลังเรียบร้อยแล้ว ทุกคนสามารถเปิดรับชมได้ทันที',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการอัปโหลดวิดีโอ',
      });
    } finally {
      setUploading(false);
    }
  };

  const formatSize = (bytes: number) => {
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
  };

  return (
    <div className="space-y-8">
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <h1 className="text-2xl font-bold text-slate-900">
          คลังวิดีโอสาธิตและการป้องกันการแพร่กระจายเชื้อ
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          อัปโหลดวิดีโอการล้างมือ 5 Moment, 7 ขั้นตอน หรือสื่อให้ความรู้ และเก็บไว้เปิดรับชมย้อนหลังได้ตลอดเวลา
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload Panel */}
        <form
          onSubmit={handleUpload}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 h-fit"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">อัปโหลดวิดีโอใหม่</h2>
              <p className="text-xs text-slate-600">รองรับ MP4, WebM, MOV (สูงสุด 150 MB)</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              เลือกไฟล์วิดีโอ *
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/*"
              disabled={!canUpload || uploading}
              onChange={handleFileChange}
              className="w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer disabled:opacity-50"
            />
            {selectedFile && (
              <p className="text-xs text-slate-600 mt-1.5">
                ไฟล์ที่เลือก: <span className="font-semibold">{selectedFile.name}</span> (
                {formatSize(selectedFile.size)})
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">ชื่อวิดีโอ *</label>
            <input
              type="text"
              required
              maxLength={150}
              disabled={!canUpload || uploading}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น สาธิตการล้างมือ 7 ขั้นตอน หน่วยงาน ICU"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">หมวดหมู่</label>
              <select
                disabled={!canUpload || uploading}
                value={category}
                onChange={(e) => setCategory(e.target.value as VideoCategory)}
                className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
              >
                {VIDEO_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">หน่วยงาน</label>
              <select
                disabled={!canUpload || uploading}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value="ทุกหน่วยงาน">ทุกหน่วยงาน</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">คำอธิบาย</label>
            <textarea
              rows={2}
              maxLength={500}
              disabled={!canUpload || uploading}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="รายละเอียดเนื้อหาในวิดีโอ"
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
            />
          </div>

          {uploading && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-bold text-indigo-700">
                <span>กำลังอัปโหลดวิดีโอ...</span>
                <span className="font-mono-num tabular-nums">{uploadProgress}%</span>
              </div>
              <div className="h-2 bg-indigo-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {canUpload ? (
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-sm rounded-xl transition-colors cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              {uploading ? 'กำลังอัปโหลด...' : 'อัปโหลดและเก็บวิดีโอลงแอป'}
            </button>
          ) : (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3 font-medium">
              สิทธิ์ระดับ 1 (บุคคลทั่วไป) สามารถรับชมวิดีโอได้ทุกเรื่อง กรุณาเข้าสู่ระบบด้วยบัญชี ICWN หรือ ICN เพื่ออัปโหลด
            </p>
          )}
        </form>

        {/* Video Library Grid */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">
              วิดีโอที่บันทึกไว้ทั้งหมด ({filteredVideos.length})
            </h2>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setCatFilter('ALL')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  catFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ทั้งหมด
              </button>
              {VIDEO_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    catFilter === c
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {filteredVideos.length === 0 ? (
            <div className="py-14 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
              <Film className="w-10 h-10 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">ยังไม่มีวิดีโอในหมวดหมู่นี้</p>
              <p className="text-xs text-slate-500 mt-1">
                เลือกไฟล์วิดีโอทางด้านซ้ายเพื่ออัปโหลดเก็บไว้ใช้งานในโรงพยาบาล
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredVideos.map((v) => {
                const canDeleteThis = canDeleteAny || (canUpload && v.createdBy === user?.uid);
                return (
                  <div
                    key={v.id}
                    className="border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-indigo-300 transition-colors"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => onPlayVideo(v)}
                        className="w-full aspect-video bg-slate-900 relative overflow-hidden group cursor-pointer block"
                      >
                        <video
                          src={v.videoUrl}
                          preload="metadata"
                          muted
                          className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity"
                        />
                        <div className="absolute inset-0 bg-slate-900/30 flex items-center justify-center">
                          <div className="w-14 h-14 rounded-full bg-white text-indigo-600 flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                            <Play className="w-6 h-6 ml-0.5" />
                          </div>
                        </div>
                      </button>

                      <div className="p-4 space-y-1.5">
                        <p className="text-xs font-semibold text-indigo-700">
                          {v.category} · {v.department}
                        </p>
                        <h3 className="text-base font-bold text-slate-900 line-clamp-1">{v.title}</h3>
                        {v.description && (
                          <p className="text-xs text-slate-600 line-clamp-2">{v.description}</p>
                        )}
                      </div>
                    </div>

                    <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span>
                        อัปโหลดโดย {v.createdByName} · {formatSize(v.fileSizeBytes)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onPlayVideo(v)}
                          className="inline-flex items-center gap-1 font-bold text-indigo-700 hover:underline cursor-pointer"
                        >
                          <Video className="w-3.5 h-3.5" /> เปิดดู
                        </button>
                        {canDeleteThis && (
                          <button
                            type="button"
                            onClick={() => deleteTrainingVideo(v)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                            title="ลบวิดีโอ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
