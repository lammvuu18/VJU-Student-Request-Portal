import React, { useState, useRef } from 'react';
import {
  procedureConfig,
  departmentOptions,
  approvalLevelOptions,
  resultFormatOptions,
} from '../../../data/mockData';
import './ProcedureConfig.css';

function ProcedureConfig({
  config: externalConfig,
  setConfig: setExternalConfig,
  onSave,
  onUploadTemplate,
  saving = false,
}) {
  const [internalConfig, setInternalConfig] = useState({
    name: 'Cấp bảng điểm',
    isActive: true,
    allowActive: true,
    allowGraduated: false,
    description: 'Cấp bảng điểm chính quy cho sinh viên theo yêu cầu...',
    department: 'Phòng Đào tạo',
    approvalLevel: '1 cấp (CV duyệt)',
    slaTotal: 3,
    subSla: 'CV: 3 ngày',
    resultFormat: 'PDF ký số qua email/portal',
    template: 'bang_diem_v2.1.docx',
    hasFee: false,
    feeAmount: '0',
  });

  const config = externalConfig || internalConfig;
  const setConfig = setExternalConfig || setInternalConfig;

  const approvalLevelsNum = parseInt(String(config.approvalLevel || '1').replace(/\D/g, ''), 10) || 1;
  const uniqueApprovalOptions = Array.from(
    new Set([
      ...(approvalLevelOptions || []),
      '1 cấp (CV duyệt)',
      '2 cấp (CV → TP)',
      '3 cấp (CV → TP → HT)',
    ])
  );
  const uniqueResultOptions = Array.from(
    new Set([
      ...(resultFormatOptions || []),
      'PDF ký số qua email/portal',
      'PDF ký số + Bản cứng',
      'Bản cứng tại trường',
    ])
  );

  const subL1Num = parseInt(String(config.subSlaL1 || ''), 10) || 0;
  const subL2Num = approvalLevelsNum >= 2 ? parseInt(String(config.subSlaL2 || ''), 10) || 0 : 0;
  const subL3Num = approvalLevelsNum >= 3 ? parseInt(String(config.subSlaL3 || ''), 10) || 0 : 0;
  const subTotal = subL1Num + subL2Num + subL3Num;
  const slaTotalNum = parseInt(String(config.slaTotal || 0), 10) || 0;
  const isSubExceeded = subTotal > slaTotalNum && slaTotalNum > 0;

  const [toastMessage, setToastMessage] = useState('');
  const fileInputRef = useRef(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  const handleChange = (field, value) => {
    setConfig((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    if (onSave) {
      onSave();
    } else {
      showToast('Đã lưu cấu hình thủ tục thành công!');
    }
  };

  const handleReset = () => {
    setConfig({
      name: procedureConfig.name || 'Cấp bảng điểm',
      isActive: true,
      description: 'Cấp bảng điểm chính quy cho sinh viên theo yêu cầu...',
      department: 'Phòng Đào tạo',
      approvalLevel: '3 cấp (CV → TP → HT)',
      slaTotal: 5,
      subSla: 'CV: 2 ngày → TP: 2 ngày → HT: 1 ngày',
      resultFormat: 'PDF ký số + Bản cứng',
      template: 'bang_diem_v2.1.docx',
      hasFee: true,
      feeAmount: '30.000',
    });
    showToast('Đã khôi phục cài đặt mặc định');
  };

  const handleFileChange = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) {
      if (onUploadTemplate) {
        await onUploadTemplate(file);
      } else {
        handleChange('template', file.name);
        showToast(`Đã chọn template mới: ${file.name}`);
      }
      e.target.value = '';
    }
  };

  return (
    <div className="procedure-config-container">
      {toastMessage && (
        <div className="pc-toast-banner">
          <span className="pc-toast-icon">✓</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Configuration Card */}
      <div className="pc-card">
        {/* Header row: Procedure Name & Active Status Switch */}
        <div className="pc-header-row">
          <div className="pc-title">{config.name}</div>
          <div className="pc-status-group">
            <span
              className="pc-status-label"
              style={{ color: config.isActive ? '#168039' : '#6B7280' }}
            >
              {config.isActive ? 'Hoạt động' : 'Tạm dừng'}
            </span>
            <div
              className={`pc-toggle-pill ${config.isActive ? 'pc-toggle-on' : 'pc-toggle-off'}`}
              onClick={() => handleChange('isActive', !config.isActive)}
              role="button"
              tabIndex={0}
              aria-label="Chuyển trạng thái hoạt động"
            >
              <div className="pc-toggle-knob" />
            </div>
          </div>
        </div>

        {/* Field 1: Tên thủ tục */}
        <div className="pc-field-block">
          <label className="pc-label">Tên thủ tục</label>
          <div className="pc-input-box">
            <input
              type="text"
              className="pc-input"
              value={config.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="Nhập tên thủ tục..."
            />
          </div>
        </div>

        {/* Field 2: Mô tả */}
        <div className="pc-field-block">
          <label className="pc-label">Mô tả</label>
          <div className="pc-textarea-box">
            <textarea
              className="pc-textarea"
              rows={3}
              value={config.description}
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="Cấp bảng điểm chính quy cho sinh viên theo yêu cầu..."
            />
          </div>
        </div>

        {/* Row 3: Phòng ban & Cấp duyệt */}
        <div className="pc-two-col-row">
          <div className="pc-col">
            <label className="pc-label">Phòng ban</label>
            <div className="pc-select-box">
              <select
                className="pc-select"
                value={config.department}
                onChange={(e) => handleChange('department', e.target.value)}
              >
                {departmentOptions.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
              <span className="pc-select-arrow">▾</span>
            </div>
          </div>

          <div className="pc-col">
            <label className="pc-label">Cấp duyệt</label>
            <div className="pc-select-box">
              <select
                className="pc-select"
                value={config.approvalLevel}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  const nextLevels = parseInt(String(nextVal).replace(/\D/g, ''), 10) || 1;
                  setConfig((prev) => ({
                    ...prev,
                    approvalLevel: nextVal,
                    subSlaL2: nextLevels >= 2 ? prev.subSlaL2 : '',
                    subSlaL3: nextLevels >= 3 ? prev.subSlaL3 : '',
                  }));
                }}
              >
                {uniqueApprovalOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <span className="pc-select-arrow">▾</span>
            </div>
          </div>
        </div>

        {/* Row 4: SLA tổng & Sub-SLA theo từng cấp duyệt */}
        <div className="pc-two-col-row">
          <div className="pc-col">
            <label className="pc-label">SLA tổng (ngày làm việc)</label>
            <div className="pc-input-box">
              <input
                type="number"
                min="1"
                className="pc-input"
                value={config.slaTotal}
                onChange={(e) =>
                  handleChange('slaTotal', parseInt(e.target.value, 10) || 0)
                }
              />
            </div>
          </div>

          <div className="pc-col">
            <label className="pc-label">Phân bổ Sub-SLA theo cấp (ngày)</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 90px', minWidth: 90 }}>
                <div style={{ fontSize: 11.5, color: '#6B7280', marginBottom: 4 }}>L1 (Chuyên viên)</div>
                <div className="pc-input-box">
                  <input
                    type="number"
                    min="1"
                    className="pc-input"
                    value={config.subSlaL1 ?? ''}
                    onChange={(e) => handleChange('subSlaL1', e.target.value)}
                    placeholder="VD: 2"
                  />
                </div>
              </div>
              {approvalLevelsNum >= 2 && (
                <div style={{ flex: '1 1 90px', minWidth: 90 }}>
                  <div style={{ fontSize: 11.5, color: '#6B7280', marginBottom: 4 }}>L2 (Trưởng phòng)</div>
                  <div className="pc-input-box">
                    <input
                      type="number"
                      min="1"
                      className="pc-input"
                      value={config.subSlaL2 ?? ''}
                      onChange={(e) => handleChange('subSlaL2', e.target.value)}
                      placeholder="VD: 1"
                    />
                  </div>
                </div>
              )}
              {approvalLevelsNum >= 3 && (
                <div style={{ flex: '1 1 90px', minWidth: 90 }}>
                  <div style={{ fontSize: 11.5, color: '#6B7280', marginBottom: 4 }}>L3 (Hiệu trưởng)</div>
                  <div className="pc-input-box">
                    <input
                      type="number"
                      min="1"
                      className="pc-input"
                      value={config.subSlaL3 ?? ''}
                      onChange={(e) => handleChange('subSlaL3', e.target.value)}
                      placeholder="VD: 1"
                    />
                  </div>
                </div>
              )}
            </div>
            <div
              style={{
                fontSize: 12,
                marginTop: 6,
                color: isSubExceeded ? '#B91C1C' : '#6B7280',
                fontWeight: isSubExceeded ? 600 : 400,
              }}
            >
              Tổng phân bổ: {subTotal} / {slaTotalNum} ngày
              {isSubExceeded ? ' (vượt quá Tổng SLA!)' : ''}
            </div>
          </div>
        </div>

        {/* Row 5: Hình thức trả kết quả & Template phôi */}
        <div className="pc-two-col-row">
          <div className="pc-col">
            <label className="pc-label">Hình thức trả kết quả</label>
            <div className="pc-select-box">
              <select
                className="pc-select"
                value={config.resultFormat}
                onChange={(e) => handleChange('resultFormat', e.target.value)}
              >
                {uniqueResultOptions.map((res) => (
                  <option key={res} value={res}>
                    {res}
                  </option>
                ))}
              </select>
              <span className="pc-select-arrow">▾</span>
            </div>
          </div>

          <div className="pc-col">
            <label className="pc-label">Template phôi</label>
            <div className="pc-template-box">
              <span className="pc-template-name" title={config.template || ''}>
                {config.template
                  ? String(config.template).split('/').pop().replace(/^proc_\d+_/, '')
                  : 'Chưa có template'}
              </span>
              <button
                type="button"
                className="pc-template-action"
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
              >
                Thay đổi
              </button>
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                accept=".docx,.html,.htm,.txt"
                onChange={handleFileChange}
              />
            </div>
          </div>
        </div>

        {/* Row 6: Trả phí & Lệ phí */}
        <div className="pc-two-col-row">
          <div className="pc-col">
            <label className="pc-label">Trả phí</label>
            <div className="pc-radio-group">
              {/* Option Có */}
              <div
                className="pc-radio-item"
                onClick={() => handleChange('hasFee', true)}
                role="button"
                tabIndex={0}
              >
                <div
                  className={`pc-custom-radio ${
                    config.hasFee ? 'pc-custom-radio--selected' : 'pc-custom-radio--unselected'
                  }`}
                >
                  {config.hasFee && <div className="pc-radio-dot" />}
                </div>
                <span
                  className="pc-radio-text"
                  style={{
                    color: config.hasFee ? '#1F2937' : '#6B7280',
                    fontWeight: config.hasFee ? 500 : 400,
                  }}
                >
                  Có
                </span>
              </div>

              {/* Option Không */}
              <div
                className="pc-radio-item"
                onClick={() => handleChange('hasFee', false)}
                role="button"
                tabIndex={0}
              >
                <div
                  className={`pc-custom-radio ${
                    !config.hasFee ? 'pc-custom-radio--selected' : 'pc-custom-radio--unselected'
                  }`}
                >
                  {!config.hasFee && <div className="pc-radio-dot" />}
                </div>
                <span
                  className="pc-radio-text"
                  style={{
                    color: !config.hasFee ? '#1F2937' : '#6B7280',
                    fontWeight: !config.hasFee ? 500 : 400,
                  }}
                >
                  Không
                </span>
              </div>
            </div>
          </div>

          <div className="pc-col">
            <label className="pc-label">Lệ phí (VNĐ)</label>
            <div className="pc-input-box">
              <input
                type="text"
                className="pc-input"
                disabled={!config.hasFee}
                value={config.hasFee ? config.feeAmount : '0'}
                onChange={(e) => handleChange('feeAmount', e.target.value)}
                placeholder="30.000"
              />
            </div>
          </div>
        </div>

        {/* Row 7: Đối tượng áp dụng */}
        <div className="pc-two-col-row">
          <div className="pc-col">
            <label className="pc-label">Đối tượng áp dụng</label>
            <div style={{ display: 'flex', gap: 20, paddingTop: 6, flexWrap: 'wrap', fontSize: 13.5 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.allowActive !== false}
                  onChange={(e) => handleChange('allowActive', e.target.checked)}
                />
                <span>Sinh viên đang học</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={Boolean(config.allowGraduated)}
                  onChange={(e) => handleChange('allowGraduated', e.target.checked)}
                />
                <span>Cựu sinh viên (Đã tốt nghiệp)</span>
              </label>
            </div>
          </div>
        </div>

        {/* Spacers & Divider */}
        <div style={{ height: 8, width: '100%' }} />
        <div className="pc-divider" />
        <div style={{ height: 4, width: '100%' }} />

        {/* Bottom Actions */}
        <div className="pc-actions-row">
          <button type="button" className="pc-btn-cancel" onClick={handleReset}>
            Hủy
          </button>
          <button type="button" className="pc-btn-save" onClick={handleSave} disabled={saving}>
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProcedureConfig;