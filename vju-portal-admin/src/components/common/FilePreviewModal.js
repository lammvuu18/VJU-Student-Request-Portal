import React, { useEffect } from 'react';
import { formatFileSize } from '../../utils/format';

function FilePreviewModal({ file, url, onClose }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!file || !url) return null;

  const name = file.name || 'Tệp đính kèm';
  const lower = name.toLowerCase();
  const mime = (file.type || '').toLowerCase();
  const isImage =
    mime.startsWith('image/') ||
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.gif') ||
    lower.endsWith('.webp');
  const isPdf = mime === 'application/pdf' || lower.endsWith('.pdf');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Xem trước ${name}`}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(17, 24, 39, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#FFFFFF',
          borderRadius: 12,
          width: '100%',
          maxWidth: 900,
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.25)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid #E5E7EB',
            gap: 12,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 15, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {name}
            </div>
            {file.size !== undefined && (
              <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>
                Dung lượng: {formatFileSize(file.size)}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '6px 12px',
              borderRadius: 8,
              border: '1px solid #D1D5DB',
              background: '#FFFFFF',
              color: '#374151',
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            Đóng ✕
          </button>
        </div>

        <div
          style={{
            padding: 16,
            background: '#F9FAFB',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'auto',
            flex: 1,
          }}
        >
          {isImage ? (
            <img
              src={url}
              alt={name}
              style={{
                maxWidth: '100%',
                maxHeight: '72vh',
                objectFit: 'contain',
                borderRadius: 6,
                background: '#FFFFFF',
              }}
            />
          ) : isPdf ? (
            <iframe
              src={url}
              title={name}
              style={{
                width: '100%',
                height: '72vh',
                border: '1px solid #E5E7EB',
                borderRadius: 6,
                background: '#FFFFFF',
              }}
            />
          ) : (
            <div style={{ padding: 24, textAlign: 'center', color: '#4B5563', fontSize: 14 }}>
              Không hỗ trợ xem trước trực tiếp định dạng tệp này.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default FilePreviewModal;
