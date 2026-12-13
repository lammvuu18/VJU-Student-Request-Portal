import React, { useState, useEffect, useCallback } from 'react';
import api from '../../../services/api';

const cardStyle = {
  background: '#FFFFFF',
  border: '1px solid #E5E7EB',
  borderRadius: 12,
  padding: 20,
};

function HolidayManagement() {
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [holidayDate, setHolidayDate] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState('holiday');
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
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

      <form onSubmit={handleAdd} style={{ ...cardStyle, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151' }}>Ngày nghỉ *</label>
          <input
            type="date"
            value={holidayDate}
            onChange={(e) => setHolidayDate(e.target.value)}
            required
            style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #D1D5DB', fontSize: 13 }}
          />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: '1 1 220px' }}>
          <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151' }}>Mô tả</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="VD: Quốc khánh 2/9, Nghỉ lễ Giáng sinh..."
            style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #D1D5DB', fontSize: 13 }}
          />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ fontSize: 12.5, fontWeight: 600, color: '#374151' }}>Loại</label>
          <select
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
          }}
        >
          {submitting ? 'Đang thêm...' : '+ Thêm ngày nghỉ'}
        </button>
      </form>

      <div style={{ ...cardStyle, overflowX: 'auto' }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 600 }}>Danh sách ngày nghỉ</h2>
        {loading ? (
          <div style={{ color: '#6B7280', fontSize: 13 }}>Đang tải...</div>
        ) : holidays.length === 0 ? (
          <div style={{ color: '#6B7280', fontSize: 13 }}>Chưa có ngày nghỉ nào được cấu hình.</div>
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
                {holidays.map((h) => (
                  <tr key={h.holiday_id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                    <td style={{ padding: '10px 8px', fontWeight: 600 }}>{h.holiday_date}</td>
                    <td style={{ padding: '10px 8px' }}>{h.description || '—'}</td>
                    <td style={{ padding: '10px 8px' }}>{h.type}</td>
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default HolidayManagement;
