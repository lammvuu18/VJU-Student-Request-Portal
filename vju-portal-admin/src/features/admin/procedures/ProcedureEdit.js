import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ProcedureConfig from './ProcedureConfig';
import FormDesigner from './FormDesigner';
import Modal from '../../../components/common/Modal';
import Button from '../../../components/common/Button';
import api from '../../../services/api';
import './ProcedureEdit.css';

const BACKEND_TO_UI_TYPE = {
  text: 'Text',
  number: 'Number',
  date: 'Date',
  dropdown: 'Dropdown',
  radio: 'Radio',
  textarea: 'Textarea',
  file: 'File upload',
};

const UI_TO_BACKEND_TYPE = {
  Text: 'text',
  Number: 'number',
  Date: 'date',
  Dropdown: 'dropdown',
  Radio: 'radio',
  Textarea: 'textarea',
};

const DEPT_NAME_MAP = {
  PDT: 'Phòng Đào tạo',
  'Phòng Đào tạo': 'Phòng Đào tạo',
  PCTSV: 'Phòng Công tác Sinh viên',
  'Phòng Công tác Sinh viên': 'Phòng Công tác Sinh viên',
  'Phòng CTSV': 'Phòng Công tác Sinh viên',
  PKHTC: 'Phòng Kế hoạch Tài chính',
  'Phòng Kế hoạch Tài chính': 'Phòng Kế hoạch Tài chính',
  'Phòng KHTC': 'Phòng Kế hoạch Tài chính',
};

const LEVEL_TO_LABEL = {
  1: '1 cấp (CV duyệt)',
  2: '2 cấp (CV → TP)',
  3: '3 cấp (CV → TP → HT)',
};

const RESULT_TYPE_TO_UI = {
  PDF: 'PDF ký số qua email/portal',
  Hardcopy: 'Bản cứng tại trường',
  Both: 'PDF ký số + Bản cứng',
};

const UI_TO_RESULT_TYPE = {
  'PDF ký số qua email/portal': 'PDF',
  'PDF ký số': 'PDF',
  'Bản cứng tại trường': 'Hardcopy',
  'Bản cứng': 'Hardcopy',
  'PDF ký số + Bản cứng': 'Both',
  PDF: 'PDF',
  Hardcopy: 'Hardcopy',
  Both: 'Both',
};

const parseSubSlaInt = (val) => {
  if (val === '' || val === null || val === undefined) return null;
  const n = parseInt(String(val), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const formatSubSlaText = (levels, l1, l2, l3) => {
  const parts = [];
  if (l1) parts.push(`CV: ${l1} ngày`);
  if (levels >= 2 && l2) parts.push(`TP: ${l2} ngày`);
  if (levels >= 3 && l3) parts.push(`HT: ${l3} ngày`);
  return parts.join(' → ');
};

const slugifyKey = (name, idx) => {
  const base = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base || `field_${idx + 1}`;
};

const DEFAULT_CONFIG = {
  name: '',
  isActive: true,
  allowActive: true,
  allowGraduated: false,
  description: '',
  department: 'Phòng Đào tạo',
  approvalLevel: '1 cấp (CV duyệt)',
  slaTotal: 3,
  subSlaL1: '',
  subSlaL2: '',
  subSlaL3: '',
  subSla: '',
  resultFormat: 'PDF ký số qua email/portal',
  template: '',
  hasFee: false,
  feeAmount: '0',
};

function ProcedureEdit() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('config');
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [savedConfig, setSavedConfig] = useState(DEFAULT_CONFIG);
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewData, setPreviewData] = useState({});
  const [previewSuccess, setPreviewSuccess] = useState(false);

  const applyProcedureToConfig = (p) => {
    const levels = p.approval_levels || 1;
    const l1 = p.sub_sla_l1_days ?? '';
    const l2 = levels >= 2 ? (p.sub_sla_l2_days ?? '') : '';
    const l3 = levels >= 3 ? (p.sub_sla_l3_days ?? '') : '';
    const nextConfig = {
      name: p.name || '',
      isActive: p.is_active !== false,
      allowActive: p.allow_active !== false,
      allowGraduated: Boolean(p.allow_graduated),
      description: p.description || '',
      department: DEPT_NAME_MAP[p.department_code] || DEPT_NAME_MAP[p.department_name] || 'Phòng Đào tạo',
      approvalLevel: LEVEL_TO_LABEL[levels] || '1 cấp (CV duyệt)',
      slaTotal: p.sla_total_days || 3,
      subSlaL1: l1,
      subSlaL2: l2,
      subSlaL3: l3,
      subSla: formatSubSlaText(levels, l1, l2, l3),
      resultFormat: RESULT_TYPE_TO_UI[p.result_type] || p.result_type || 'PDF ký số qua email/portal',
      template: p.template_file_path || '',
      hasFee: Boolean(p.is_fee_required),
      feeAmount: p.fee_amount ? String(p.fee_amount) : '0',
    };
    setConfig(nextConfig);
    setSavedConfig(nextConfig);
  };

  useEffect(() => {
    if (!id) {
      setConfig(DEFAULT_CONFIG);
      setSavedConfig(DEFAULT_CONFIG);
      setFields([
        {
          id: 1,
          name: 'Họ và tên',
          key: 'full_name',
          type: 'Text',
          required: true,
          auto_fill_field: 'student.full_name',
          placeholder: 'Hệ thống tự động điền',
          values: [],
        },
        {
          id: 2,
          name: 'Mã số sinh viên',
          key: 'mssv',
          type: 'Text',
          required: true,
          auto_fill_field: 'student.mssv',
          placeholder: 'Hệ thống tự động điền',
          values: [],
        },
      ]);
      setLoading(false);
      return;
    }

    let mounted = true;
    setLoading(true);
    setFields([]);
    api.admin
      .getProcedureDetail(id)
      .then((res) => {
        if (!mounted || !res?.data) return;
        const p = res.data;
        applyProcedureToConfig(p);

        const mappedFields = (p.form_fields || []).map((f, idx) => ({
          id: f.field_id || idx + 1,
          name: f.field_name,
          key: f.field_key,
          type: BACKEND_TO_UI_TYPE[(f.data_type || 'text').toLowerCase()] || 'Text',
          required: Boolean(f.is_required),
          placeholder: f.placeholder || '',
          auto_fill_field: f.auto_fill_field || null,
          values: Array.isArray(f.dropdown_options) ? f.dropdown_options : [],
        }));

        const mappedAttachments = (p.attachment_configs || []).map((c, idx) => ({
          id: 100000 + (c.config_id || idx + 1),
          name: c.item_name,
          key: `attachment_${c.config_id || idx + 1}`,
          type: 'File upload',
          required: Boolean(c.is_required),
          placeholder: '',
          values: [],
        }));

        setFields([...mappedFields, ...mappedAttachments]);
      })
      .catch((err) => {
        if (mounted) {
          setStatusMsg({ type: 'error', text: err.message || 'Không tải được chi tiết thủ tục.' });
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [id]);

  const handleUploadTemplate = async (file) => {
    if (!file) return;
    setStatusMsg({ type: '', text: '' });
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.admin.uploadProcedureTemplate(id || null, formData);
      const savedPath = res?.data?.template_file_path || file.name;
      setConfig((prev) => ({ ...prev, template: savedPath }));
      setStatusMsg({
        type: 'success',
        text: res?.message || `Đã tải lên template '${file.name}' thành công.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err.message || 'Không thể tải lên tệp template.',
      });
    }
  };

  const handleSaveAll = async () => {
    setStatusMsg({ type: '', text: '' });
    if (!config.name || !config.name.trim()) {
      setActiveTab('config');
      setStatusMsg({ type: 'error', text: 'Vui lòng nhập Tên thủ tục trước khi lưu.' });
      return;
    }

    const approvalLevels = parseInt(String(config.approvalLevel).replace(/\D/g, ''), 10) || 1;
    const slaTotal = Math.max(1, parseInt(String(config.slaTotal), 10) || 3);
    const feeDigits = parseInt(String(config.feeAmount || '0').replace(/\D/g, ''), 10) || 0;

    const subL1 = parseSubSlaInt(config.subSlaL1);
    const subL2 = approvalLevels >= 2 ? parseSubSlaInt(config.subSlaL2) : null;
    const subL3 = approvalLevels >= 3 ? parseSubSlaInt(config.subSlaL3) : null;
    const subSum = (subL1 || 0) + (subL2 || 0) + (subL3 || 0);
    if (subSum > slaTotal) {
      setActiveTab('config');
      setStatusMsg({
        type: 'error',
        text: `Tổng Sub-SLA các cấp (${subSum} ngày) không được vượt quá Tổng SLA (${slaTotal} ngày).`,
      });
      return;
    }

    const formFieldsPayload = [];
    const attachmentConfigsPayload = [];
    const usedKeys = new Set();

    fields.forEach((f, idx) => {
      if (f.type === 'File upload') {
        attachmentConfigsPayload.push({
          item_name: (f.name || `Tệp đính kèm ${idx + 1}`).trim(),
          is_required: Boolean(f.required),
          allowed_formats: 'PDF,JPG,PNG',
          max_size_mb: 5,
          display_order: attachmentConfigsPayload.length + 1,
        });
        return;
      }

      let key = (f.key || '').trim() || slugifyKey(f.name, idx);
      while (usedKeys.has(key)) {
        key = `${key}_${idx + 1}`;
      }
      usedKeys.add(key);

      const dataType = UI_TO_BACKEND_TYPE[f.type] || String(f.type || 'text').toLowerCase();
      formFieldsPayload.push({
        field_name: (f.name || key).trim(),
        field_key: key,
        data_type: dataType,
        is_required: Boolean(f.required),
        placeholder: f.placeholder || null,
        auto_fill_field: f.auto_fill_field || null,
        dropdown_options:
          dataType === 'dropdown' || dataType === 'radio'
            ? (f.values || []).map((v) => String(v).trim()).filter(Boolean)
            : null,
        display_order: formFieldsPayload.length + 1,
      });
    });

    const payload = {
      name: config.name.trim(),
      description: (config.description || '').trim(),
      department: config.department || 'Phòng Đào tạo',
      sla_total_days: slaTotal,
      approval_levels: approvalLevels,
      sub_sla_l1_days: subL1,
      sub_sla_l2_days: subL2,
      sub_sla_l3_days: subL3,
      result_type: UI_TO_RESULT_TYPE[config.resultFormat] || 'PDF',
      template_file_path: config.template || null,
      is_fee_required: Boolean(config.hasFee && feeDigits > 0),
      fee_amount: config.hasFee ? feeDigits : 0,
      allow_active: config.allowActive !== false,
      allow_graduated: Boolean(config.allowGraduated),
      is_active: config.isActive !== false,
      form_fields: formFieldsPayload,
      attachment_configs: attachmentConfigsPayload,
    };

    setSaving(true);
    try {
      if (isNew) {
        const res = await api.admin.createProcedure(payload);
        if (res?.data) applyProcedureToConfig(res.data);
        const createdId = res?.data?.type_id;
        setStatusMsg({ type: 'success', text: res?.message || 'Tạo thủ tục thành công.' });
        if (createdId) {
          navigate(`/admin/procedures/edit/${createdId}`, { replace: true });
        }
      } else {
        const res = await api.admin.updateProcedure(id, payload);
        if (res?.data) applyProcedureToConfig(res.data);
        setStatusMsg({ type: 'success', text: res?.message || 'Cập nhật thủ tục thành công.' });
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Lưu thủ tục thất bại.' });
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewSubmit = (e) => {
    e.preventDefault();
    setPreviewSuccess(true);
    setTimeout(() => {
      setPreviewSuccess(false);
      setIsPreviewOpen(false);
    }, 2000);
  };

  return (
    <div className="procedure-edit-container">
      {/* Top Header Bar */}
      <div className="procedure-edit-topbar">
        <h1 className="procedure-edit-title">{isNew ? 'Tạo thủ tục mới' : 'Chỉnh sửa thủ tục'}</h1>
        <div className="procedure-edit-actions">
          {activeTab === 'form' && (
            <button
              type="button"
              className="procedure-btn-secondary"
              onClick={() => setIsPreviewOpen(true)}
            >
              Xem trước biểu mẫu
            </button>
          )}
          <button
            type="button"
            className="pc-btn-save"
            style={{ padding: '8px 16px', fontSize: 13 }}
            onClick={handleSaveAll}
            disabled={saving || loading}
          >
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
          <button
            type="button"
            className="procedure-btn-back"
            onClick={() => navigate('/admin/procedures')}
          >
            ← Quản lý thủ tục
          </button>
        </div>
      </div>

      {statusMsg.text && (
        <div
          role="alert"
          style={{
            padding: '12px 16px',
            borderRadius: 8,
            marginBottom: 14,
            fontSize: 13.5,
            fontWeight: 500,
            background: statusMsg.type === 'error' ? '#FEF2F2' : '#ECFDF5',
            border: `1px solid ${statusMsg.type === 'error' ? '#FCA5A5' : '#A7F3D0'}`,
            color: statusMsg.type === 'error' ? '#B91C1C' : '#065F46',
          }}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Pill Tab Switcher */}
      <div className="procedure-tabs-pill">
        <button
          type="button"
          className={`procedure-tab-item ${activeTab === 'config' ? 'active-tab' : ''}`}
          onClick={() => setActiveTab('config')}
        >
          Cấu hình thủ tục
        </button>
        <button
          type="button"
          className={`procedure-tab-item ${activeTab === 'form' ? 'active-tab' : ''}`}
          onClick={() => setActiveTab('form')}
        >
          Thiết kế form
        </button>
      </div>

      {/* Tab Content Area */}
      <div className="procedure-content-area">
        {loading ? (
          <div style={{ padding: 24, color: '#6B7280', fontSize: 14 }}>Đang tải thông tin thủ tục...</div>
        ) : activeTab === 'config' ? (
          <ProcedureConfig
            config={config}
            setConfig={setConfig}
            onSave={handleSaveAll}
            onReset={() => setConfig({ ...savedConfig })}
            onUploadTemplate={handleUploadTemplate}
            saving={saving}
          />
        ) : (
          <FormDesigner fields={fields} setFields={setFields} />
        )}
      </div>

      {/* Interactive Modal: Xem trước biểu mẫu */}
      <Modal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        title={`Xem trước biểu mẫu: ${config.name || 'Thủ tục mới'}`}
        subtitle="Mô phỏng giao diện sinh viên sẽ điền khi nộp hồ sơ trực tuyến"
      >
        {previewSuccess ? (
          <div style={{ textAlign: 'center', padding: '32px 0' }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                backgroundColor: '#ECFDF5',
                color: '#059669',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
                fontSize: 28,
              }}
            >
              ✓
            </div>
            <h3 style={{ fontSize: 18, color: '#111827', marginBottom: 8, fontWeight: 600 }}>
              Kiểm tra biểu mẫu thành công!
            </h3>
            <p style={{ fontSize: 14, color: '#6B7280' }}>
              Tất cả các trường đã được điền và hợp lệ theo cấu hình đã thiết lập.
            </p>
          </div>
        ) : (
          <form onSubmit={handlePreviewSubmit}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {fields.map((field) => (
                <div key={field.id} className="modal-field">
                  <label
                    style={{
                      display: 'block',
                      marginBottom: 6,
                      fontSize: 13,
                      fontWeight: 500,
                      color: '#374151',
                    }}
                  >
                    {field.name}{' '}
                    {field.required && <span style={{ color: '#DC2626' }}>*</span>}
                  </label>

                  {field.type === 'Text' && (
                    <input
                      type="text"
                      required={field.required}
                      placeholder={field.placeholder || `Nhập ${field.name.toLowerCase()}...`}
                      value={previewData[field.key] || ''}
                      onChange={(e) => setPreviewData({ ...previewData, [field.key]: e.target.value })}
                      style={{ width: '100%', padding: '10px 12px', border: '1px solid #D1D5DB', borderRadius: 8, fontSize: 14 }}
                    />
                  )}

                  {field.type === 'Date' && (
                    <input
                      type="date"
                      required={field.required}
                      value={previewData[field.key] || ''}
                      onChange={(e) => setPreviewData({ ...previewData, [field.key]: e.target.value })}
                      style={{ width: '100%', padding: '10px 12px', border: '1px solid #D1D5DB', borderRadius: 8, fontSize: 14 }}
                    />
                  )}

                  {field.type === 'Number' && (
                    <input
                      type="number"
                      required={field.required}
                      min="1"
                      placeholder={field.placeholder || 'Nhập số...'}
                      value={previewData[field.key] || ''}
                      onChange={(e) => setPreviewData({ ...previewData, [field.key]: e.target.value })}
                      style={{ width: '100%', padding: '10px 12px', border: '1px solid #D1D5DB', borderRadius: 8, fontSize: 14 }}
                    />
                  )}

                  {field.type === 'Dropdown' && (
                    <select
                      required={field.required}
                      value={previewData[field.key] || ''}
                      onChange={(e) => setPreviewData({ ...previewData, [field.key]: e.target.value })}
                      style={{ width: '100%', padding: '10px 12px', border: '1px solid #D1D5DB', borderRadius: 8, fontSize: 14, backgroundColor: '#fff' }}
                    >
                      <option value="">-- Chọn {field.name.toLowerCase()} --</option>
                      {(field.values || []).map((v, i) => (
                        <option key={i} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  )}

                  {field.type === 'Radio' && (
                    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', paddingTop: 4 }}>
                      {(field.values || []).map((v, i) => (
                        <label key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer' }}>
                          <input
                            type="radio"
                            name={field.key}
                            required={field.required}
                            value={v}
                            checked={previewData[field.key] === v}
                            onChange={(e) => setPreviewData({ ...previewData, [field.key]: e.target.value })}
                          />
                          {v}
                        </label>
                      ))}
                    </div>
                  )}

                  {field.type === 'Textarea' && (
                    <textarea
                      rows={3}
                      required={field.required}
                      placeholder={field.placeholder || 'Nhập nội dung...'}
                      value={previewData[field.key] || ''}
                      onChange={(e) => setPreviewData({ ...previewData, [field.key]: e.target.value })}
                      style={{ width: '100%', padding: '10px 12px', border: '1px solid #D1D5DB', borderRadius: 8, fontSize: 14, fontFamily: 'inherit' }}
                    />
                  )}

                  {field.type === 'File upload' && (
                    <input
                      type="file"
                      required={field.required}
                      style={{ width: '100%', padding: '8px', border: '1px dashed #D1D5DB', borderRadius: 8, fontSize: 13 }}
                    />
                  )}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 24, paddingTop: 16, borderTop: '1px solid #F3F4F6' }}>
              <Button type="button" variant="secondary" onClick={() => setIsPreviewOpen(false)}>
                Đóng
              </Button>
              <Button type="submit" variant="primary">
                Gửi thử nghiệm
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export default ProcedureEdit;
