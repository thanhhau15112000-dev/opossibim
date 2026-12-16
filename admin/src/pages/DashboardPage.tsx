import { useEffect, useState } from 'react';
import {
  API_ENDPOINTS,
  type DashboardSummary,
  type HealthResponse,
} from '@opossibim/shared';
import { apiClient } from '../lib/apiClient.ts';

const INITIAL_SUMMARY: DashboardSummary = {
  totalBeds: 0,
  availableBeds: 0,
  occupiedBeds: 0,
  maintenanceBeds: 0,
  pendingRegistrations: 0,
  openMaintenanceRequests: 0,
  totalOutstandingDebt: 0,
};

export function DashboardPage() {
  const [apiStatus, setApiStatus] = useState<'checking' | 'ok' | 'error'>(
    'checking'
  );
  const summary = INITIAL_SUMMARY;

  useEffect(() => {
    let active = true;
    apiClient
      .get<HealthResponse>(API_ENDPOINTS.HEALTH)
      .then((res) => {
        if (active) {
          setApiStatus(res.status === 'ok' ? 'ok' : 'error');
        }
      })
      .catch(() => {
        if (active) setApiStatus('error');
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <div className="stats-grid">
        <div className="card">
          <div className="card-label">Giường trống / Tổng giường</div>
          <div className="card-value">
            {summary.availableBeds} / {summary.totalBeds}
          </div>
          <div className="card-sub">
            Đang ở: {summary.occupiedBeds} • Bảo trì: {summary.maintenanceBeds}
          </div>
        </div>

        <div className="card">
          <div className="card-label">Đơn đăng ký chờ duyệt</div>
          <div className="card-value">{summary.pendingRegistrations}</div>
          <div className="card-sub">Cần Ban quản lý xét duyệt</div>
        </div>

        <div className="card">
          <div className="card-label">Sự cố bảo trì chưa xử lý</div>
          <div className="card-value">{summary.openMaintenanceRequests}</div>
          <div className="card-sub">Mới tạo & Đang xử lý</div>
        </div>

        <div className="card">
          <div className="card-label">Tổng công nợ hiện tại</div>
          <div className="card-value">
            {summary.totalOutstandingDebt.toLocaleString('vi-VN')} ₫
          </div>
          <div className="card-sub">Tiền phòng + Điện nước</div>
        </div>
      </div>

      <div className="card">
        <div className="card-label">
          Trạng thái kết nối Backend API (<code>/api/health</code>)
        </div>
        {apiStatus === 'checking' && <span>Đang kiểm tra kết nối...</span>}
        {apiStatus === 'ok' && (
          <span className="status-pill ok">● Kết nối API thành công</span>
        )}
        {apiStatus === 'error' && (
          <span className="status-pill error">
            ● Chưa kết nối được API (hãy chạy <code>pnpm dev:api</code>)
          </span>
        )}
      </div>
    </div>
  );
}
