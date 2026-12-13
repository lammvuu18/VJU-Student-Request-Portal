import React, { useState, useEffect, useCallback } from 'react';
import api from '../../../services/api';

const cardStyle = {
  background: '#FFFFFF',
  border: '1px solid #E5E7EB',
  borderRadius: 12,
  padding: 20,
};

function AdminDashboard() {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (fromDate) params.from_date = fromDate;
      if (toDate) params.to_date = toDate;
      if (departmentId) params.department_id = departmentId;
      const res = await api.admin.getDashboard(params);
      setData(res?.data || null);
    } catch (err) {
      setError(err.message || 'Không thể tải dữ liệu thống kê.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, departmentId]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const overview = data?.overview || {};
  const sla = data?.sla_compliance || {};
  const satisfaction = data?.satisfaction || {};
  const byProcedure = data?.by_procedure || [];
  const byDepartment = data?.by_department || [];

  const statItems = [
    { label: 'Tổng yêu cầu', value: overview.total_requests ?? 0, color: '#111827' },
    { label: 'Chờ tiếp nhận / TT', value: overview.pending ?? 0, color: '#D97706' },
    { label: 'Đang xử lý', value: overview.processing ?? 0, color: '#2563EB' },
    { label: 'Hoàn thành', value: overview.completed ?? 0, color: '#059669' },
    { label: 'Từ chối', value: overview.rejected ?? 0, color: '#DC2626' },
    { label: 'Đã hủy', value: overview.cancelled ?? 0, color: '#6B7280' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#111827' }}>
          Dashboard thống kê hệ thống
        </h1>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="Từ ngày"
            style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #D1D5DB', fontSize: 13 }}
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="Đến ngày"
            style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #D1D5DB', fontSize: 13 }}
          />
          <select
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            aria-label="Lọc phòng ban"
            style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #D1D5DB', fontSize: 13, background: '#fff' }}
          >
            <option value="">Tất cả phòng ban</option>
            <option value="1">Phòng Công tác Sinh viên (PCTSV)</option>
            <option value="2">Phòng Đào tạo (PĐT)</option>
            <option value="3">Phòng Kế hoạch Tài chính (PKHTC)</option>
          </select>
          <button
            type="button"
            onClick={fetchDashboard}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              border: 'none',
              background: '#AA2327',
              color: '#fff',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Lọc
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#B91C1C', borderRadius: 8, fontSize: 13 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ ...cardStyle, color: '#6B7280', fontSize: 14 }}>Đang tải dữ liệu thống kê...</div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
            {statItems.map((item) => (
              <div key={item.label} style={cardStyle}>
                <div style={{ fontSize: 12.5, color: '#6B7280', marginBottom: 8 }}>{item.label}</div>
                <div style={{ fontSize: 28, fontWeight: 700, color: item.color }}>{item.value}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
            <div style={cardStyle}>
              <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 600 }}>Tỷ lệ đúng hạn SLA</h2>
              <div style={{ fontSize: 32, fontWeight: 700, color: '#059669', marginBottom: 6 }}>
                {sla.compliance_rate ?? 0}%
              </div>
              <div style={{ fontSize: 13, color: '#4B5563' }}>
                Đúng hạn: <strong>{sla.on_time ?? 0}</strong> &nbsp;|&nbsp; Quá hạn: <strong>{sla.overdue ?? 0}</strong>
              </div>
            </div>

            <div style={cardStyle}>
              <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 600 }}>Mức độ hài lòng sinh viên</h2>
              <div style={{ fontSize: 32, fontWeight: 700, color: '#D97706', marginBottom: 6 }}>
                {satisfaction.avg_star_rating ?? 0} / 5.0 ★
              </div>
              <div style={{ fontSize: 13, color: '#4B5563' }}>
                Tổng lượt đánh giá: <strong>{satisfaction.total_feedbacks ?? 0}</strong>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
            <div style={cardStyle}>
              <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 600 }}>Thống kê theo thủ tục</h2>
              {byProcedure.length === 0 ? (
                <div style={{ color: '#6B7280', fontSize: 13 }}>Chưa có dữ liệu.</div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #E5E7EB', textAlign: 'left', color: '#6B7280' }}>
                      <th style={{ padding: '8px 6px' }}>Thủ tục</th>
                      <th style={{ padding: '8px 6px', textAlign: 'right' }}>Tổng đơn</th>
                      <th style={{ padding: '8px 6px', textAlign: 'right' }}>TB xử lý (giờ)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byProcedure.map((p) => (
                      <tr key={p.type_id || p.type_name} style={{ borderBottom: '1px solid #F3F4F6' }}>
                        <td style={{ padding: '10px 6px', fontWeight: 500 }}>{p.type_name}</td>
                        <td style={{ padding: '10px 6px', textAlign: 'right' }}>{p.total}</td>
                        <td style={{ padding: '10px 6px', textAlign: 'right' }}>{p.avg_processing_hours}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div style={cardStyle}>
              <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 600 }}>Thống kê theo phòng ban</h2>
              {byDepartment.length === 0 ? (
                <div style={{ color: '#6B7280', fontSize: 13 }}>Chưa có dữ liệu.</div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #E5E7EB', textAlign: 'left', color: '#6B7280' }}>
                      <th style={{ padding: '8px 6px' }}>Phòng ban</th>
                      <th style={{ padding: '8px 6px', textAlign: 'right' }}>Tổng đơn</th>
                      <th style={{ padding: '8px 6px', textAlign: 'right' }}>Đúng hạn SLA</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byDepartment.map((d) => (
                      <tr key={d.department_id || d.department_name} style={{ borderBottom: '1px solid #F3F4F6' }}>
                        <td style={{ padding: '10px 6px', fontWeight: 500 }}>{d.department_name}</td>
                        <td style={{ padding: '10px 6px', textAlign: 'right' }}>{d.total}</td>
                        <td style={{ padding: '10px 6px', textAlign: 'right' }}>{d.on_time_rate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default AdminDashboard;
