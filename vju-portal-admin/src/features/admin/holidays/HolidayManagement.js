import React, { useState, useEffect, useCallback } from 'react';
import api from '../../../services/api';

const cardStyle = {
  background: '#FFFFFF',
  border: '1px solid #E5E7EB',
  borderRadius: 12,
  padding: 20,
  boxSizing: 'border-box',
};

const HOLIDAY_TYPE_META = {
  holiday: { label: 'Nghỉ lễ', bg: '#FEE2E2', color: '#B91C1C' },
  tet: { label: 'Nghỉ Tết', bg: '#FEF3C7', color: '#92400E' },
  school: { label: 'Lịch trường', bg: '#DBEAFE', color: '#1D4ED8' },
};

function HolidayManagement() {
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [holidayDate, setHolidayDate] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState('holiday');
  const [filterDate, setFilterDate] = useState('');
  const [filterKeyword, setFilterKeyword] = useState('');
  const [filterType, setFilterType] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadHolidays = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.admin.getHolidays();
      setHolidays(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err.message || 'Không thể tải danh sách ngày nghỉ.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHolidays();
  }, [loadHolidays]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!holidayDate) {
      setError('Vui lòng chọn ngày nghỉ.');
      return;
    }
    setSubmitting(true);
    try {
      const year = parseInt(holidayDate.slice(0, 4), 10) || new Date().getFullYear();
      await api.admin.createHoliday({
        holiday_date: holidayDate,
        description: description.trim() || 'Ngày nghỉ lễ',
        type,
        year,
      });
      setHolidayDate('');
      setDescription('');
      setSuccess('Đã thêm ngày nghỉ thành công.');
      loadHolidays();
    } catch (err) {
      setError(err.message || 'Không thể thêm ngày nghỉ.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    setError('');
    setSuccess('');
    try {
      await api.admin.deleteHoliday(id);
      setSuccess('Đã xóa ngày nghỉ.');
      loadHolidays();
    } catch (err) {
      setError(err.message || 'Không thể xóa ngày nghỉ.');
    }
  };

  const trimmedKeyword = filterKeyword.trim().toLowerCase();
  const hasActiveFilter = Boolean(filterDate || trimmedKeyword || filterType);

  const filteredHolidays = holidays.filter((h) => {
    if (filterType && (h.type || '').toLowerCase() !== filterType) {
      return false;
    }
    if (filterDate && h.holiday_date !== filterDate) {
      return false;
    }
    if (trimmedKeyword) {
      const typeLabel = (HOLIDAY_TYPE_META[h.type]?.label || h.type || '').toLowerCase();
      const desc = (h.description || '').toLowerCase();
      const dateStr = (h.holiday_date || '').toLowerCase();
      const yearStr = String(h.year || '');
      if (
        !desc.includes(trimmedKeyword) &&
        !dateStr.includes(trimmedKeyword) &&
        !yearStr.includes(trimmedKeyword) &&
        !typeLabel.includes(trimmedKeyword)
      ) {
        return false;
      }
    }
    return true;
  });

  const handleResetFilters = () => {
    setFilterDate('');
    setFilterKeyword('');
    setFilterType('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '24px 28px 36px', boxSizing: 'border-box', maxWidth: 1208, width: '100%' }}>
      <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#111827' }}>
        Quản lý ngày nghỉ lễ (Cấu hình SLA)
      </h1>

      {error && (
        <div role="alert" style={{ padding: '12px 16px', background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#B91C1C', borderRadius: 8, fontSize: 13 }}>
          {error}
        </div>
      )}
      {success && (
        <div style={{ padding: '12px 16px', background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#065F46', borderRadius: 8, fontSize: 13 }}>
          {success}
        </div>
      )}

      {/* Card 1: Form thêm ngày nghỉ mới */}
      <div style={cardStyle}>
        <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 600, color: '#1F2937' }}>
          Thêm ngày nghỉ mới
        </h2>
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="add-holiday-date" style={{ fontSize: 12.5, fontWeight: 600, color: '#374151' }}>
              Ngày nghỉ *
            </label>
            <input
              id="add-holiday-date"
              type="date"
              value={holidayDate}
              onChange={(e) => setHolidayDate(e.target.value)}
              required
              style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #D1D5DB', fontSize: 13 }}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: '1 1 220px', minWidth: 180 }}>
            <label htmlFor="add-holiday-desc" style={{ fontSize: 12.5, fontWeight: 600, color: '#374151' }}>
              Mô tả
            </label>
            <input
              id="add-holiday-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="VD: Quốc khánh 2/9, Nghỉ lễ Giáng sinh..."
              style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #D1D5DB', fontSize: 13, width: '100%', boxSizing: 'border-box' }}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="add-holiday-type" style={{ fontSize: 12.5, fontWeight: 600, color: '#374151' }}>
              Loại
            </label>
            <select
              id="add-holiday-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #D1D5DB', fontSize: 13, background: '#fff' }}
            >
              <option value="holiday">Nghỉ lễ</option>
              <option value="tet">Nghỉ Tết</option>
              <option value="school">Lịch trường</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={submitting}
            style={{
              padding: '9px 16px',
              borderRadius: 8,
              border: 'none',
              background: '#AA2327',
              color: '#fff',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {submitting ? 'Đang thêm...' : '+ Thêm ngày nghỉ'}
          </button>
        </form>
      </div>

      {/* Card 2: Danh sách ngày nghỉ kèm bộ lọc */}
      <div style={{ ...cardStyle, overflowX: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#1F2937' }}>Danh sách ngày nghỉ</h2>
          {!loading && (
            <span style={{ fontSize: 12.5, color: '#6B7280' }}>
              Hiển thị <strong>{filteredHolidays.length}</strong> / <strong>{holidays.length}</strong> ngày nghỉ
            </span>
          )}
        </div>

        {/* Filter bar: Ngày, Mô tả, Loại */}
        <div
          style={{
            display: 'flex',
            gap: 12,
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            marginBottom: 16,
            padding: 12,
            background: '#F9FAFB',
            borderRadius: 10,
            border: '1px solid #E5E7EB',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label htmlFor="filter-holiday-date" style={{ fontSize: 12, fontWeight: 600, color: '#4B5563' }}>
              Lọc theo ngày
            </label>
            <input
              id="filter-holiday-date"
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #D1D5DB', fontSize: 13, background: '#fff' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: '1 1 200px', minWidth: 160 }}>
            <label htmlFor="filter-holiday-desc" style={{ fontSize: 12, fontWeight: 600, color: '#4B5563' }}>
              Tìm theo mô tả
            </label>
            <input
              id="filter-holiday-desc"
              type="text"
              value={filterKeyword}
              onChange={(e) => setFilterKeyword(e.target.value)}
              placeholder="Tìm theo mô tả, ngày hoặc năm..."
              style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid #D1D5DB', fontSize: 13, background: '#fff', width: '100%', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 150 }}>
            <label htmlFor="filter-holiday-type" style={{ fontSize: 12, fontWeight: 600, color: '#4B5563' }}>
              Lọc theo loại
            </label>
            <select
              id="filter-holiday-type"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid #D1D5DB', fontSize: 13, background: '#fff' }}
            >
              <option value="">Tất cả loại</option>
              <option value="holiday">Nghỉ lễ</option>
              <option value="tet">Nghỉ Tết</option>
              <option value="school">Lịch trường</option>
            </select>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              style={{
                padding: '7px 12px',
                borderRadius: 8,
                border: '1px solid #D1D5DB',
                background: '#FFFFFF',
                color: '#374151',
                fontSize: 12.5,
                fontWeight: 500,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              Xóa bộ lọc
            </button>
          )}
        </div>

        {loading ? (
          <div style={{ color: '#6B7280', fontSize: 13 }}>Đang tải...</div>
        ) : holidays.length === 0 ? (
          <div style={{ color: '#6B7280', fontSize: 13 }}>Chưa có ngày nghỉ nào được cấu hình.</div>
        ) : filteredHolidays.length === 0 ? (
          <div style={{ color: '#6B7280', fontSize: 13, padding: '16px 0', textAlign: 'center' }}>
            Không tìm thấy ngày nghỉ nào phù hợp với bộ lọc.
          </div>
        ) : (
          <div style={{ width: '100%', overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: 520, borderCollapse: 'collapse', fontSize: 13.5 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #E5E7EB', textAlign: 'left', color: '#6B7280' }}>
                  <th style={{ padding: '10px 8px' }}>Ngày</th>
                  <th style={{ padding: '10px 8px' }}>Mô tả</th>
                  <th style={{ padding: '10px 8px' }}>Loại</th>
                  <th style={{ padding: '10px 8px' }}>Năm</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredHolidays.map((h) => {
                  const typeMeta = HOLIDAY_TYPE_META[h.type] || {
                    label: h.type || '—',
                    bg: '#F3F4F6',
                    color: '#374151',
                  };
                  return (
                    <tr key={h.holiday_id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                      <td style={{ padding: '10px 8px', fontWeight: 600, whiteSpace: 'nowrap' }}>{h.holiday_date}</td>
                      <td style={{ padding: '10px 8px' }}>{h.description || '—'}</td>
                      <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '2px 10px',
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 500,
                            background: typeMeta.bg,
                            color: typeMeta.color,
                          }}
                        >
                          {typeMeta.label}
                        </span>
                      </td>
                      <td style={{ padding: '10px 8px' }}>{h.year}</td>
                      <td style={{ padding: '10px 8px', textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => handleDelete(h.holiday_id)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 6,
                            border: '1px solid #FCA5A5',
                            background: '#FEF2F2',
                            color: '#B91C1C',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          Xóa
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default HolidayManagement;
