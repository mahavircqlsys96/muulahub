import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { toast, ToastContainer } from 'react-toastify';
import { get_reports } from '../../utils/thunkApis';
import apiInstance from '../../utils/apiInstance';
import {
  PageHeader, FilterSelect, TableCard, TableHead, ActionBtn,
  Pagination, EmptyRow, LoadingRow, StatusBadge, formatDate
} from '../../components/common/PageTable';
import { usePermissions } from '../../utils/permissions';
import { imageBaseUrl } from '../../services/api';

const ReportsList = () => {
  const { can, isSuperAdmin } = usePermissions();
  const dispatch = useDispatch();
  const [data, setData] = useState({ list: [], total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [reportType, setReportType] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(null);
  const [modalMedia, setModalMedia] = useState(null);

  const canEdit = isSuperAdmin || can('reports', 'edit') || can('reports', 'review');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { payload } = await dispatch(get_reports({ page, limit: 10, reportType, status }));
      if (payload) {
        setData({
          list: payload.list || payload.reports_list || [],
          total: payload.total || 0,
          totalPages: payload.totalPages || 1
        });
      }
    } catch {
      toast.error('Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, [dispatch, page, reportType, status]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const updateReport = async (id, newStatus) => {
    setStatusUpdating(id);
    try {
      await apiInstance.put(`/reports/${id}`, { status: newStatus });
      toast.success(`Report status changed to ${newStatus}`);
      setData(prev => ({
        ...prev,
        list: prev.list.map(item => item.id === id ? { ...item, status: newStatus } : item)
      }));
    } catch {
      toast.error('Failed to update report status');
    } finally {
      setStatusUpdating(null);
    }
  };

  const isVideoUrl = (url = '', type = '') => {
    if (type === 'video') return true;
    const clean = String(url).toLowerCase();
    return clean.endsWith('.mp4') || clean.endsWith('.mov') || clean.endsWith('.webm') || clean.endsWith('.m4v');
  };

  return (
    <div>
      <ToastContainer position="top-right" autoClose={2500} />
      <PageHeader title="Reports" subtitle={`${data.total} total reports`} />

      <TableCard>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #f3f4f6', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <FilterSelect
            value={reportType}
            onChange={e => { setReportType(e.target.value); setPage(1); }}
            options={[
              { value: 'user', label: 'User' },
              { value: 'post', label: 'Post' },
              { value: 'job', label: 'Job' }
            ]}
            placeholder="All Types"
          />
          <FilterSelect
            value={status}
            onChange={e => { setStatus(e.target.value); setPage(1); }}
            options={[
              { value: 'pending', label: 'Pending' },
              { value: 'resolved', label: 'Resolved' },
              { value: 'rejected', label: 'Rejected' }
            ]}
            placeholder="All Status"
          />
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <TableHead columns={['Sr. No.', 'Reporter', 'Type', 'Reported Content / Media', 'Reason', 'Status', 'Date', 'Actions']} />
            <tbody>
              {loading && <LoadingRow cols={8} />}
              {!loading && !data.list?.length && <EmptyRow cols={8} message="No reports found" />}
              {!loading && data.list?.map((r, i) => {
                const target = r.targetDetails || {};
                const mediaList = Array.isArray(target.media) ? target.media : (Array.isArray(target.postMedia) ? target.postMedia : []);
                const firstMedia = mediaList[0];
                const rawUrl = firstMedia?.mediaUrl || firstMedia?.url || firstMedia?.thumbnail;
                const mediaUrl = rawUrl ? (rawUrl.startsWith('http') ? rawUrl : `${imageBaseUrl}${rawUrl}`) : null;
                const isVideo = isVideoUrl(rawUrl, firstMedia?.type);

                return (
                  <tr key={r.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                    <td style={{ padding: '12px 16px', color: '#9ca3af', fontSize: '13px' }}>
                      {(page - 1) * 10 + i + 1}
                    </td>

                    <td style={{ padding: '12px 16px', minWidth: '160px' }}>
                      <div style={{ fontWeight: '600', fontSize: '14px', color: '#0f172a' }}>{r.reporter?.name || 'Unknown'}</div>
                      <div style={{ color: '#9ca3af', fontSize: '12px' }}>{r.reporter?.email}</div>
                    </td>

                    <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
                      <span style={{
                        padding: '3px 8px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: '700',
                        textTransform: 'uppercase',
                        background: r.reportType === 'post' ? '#ede9fe' : r.reportType === 'user' ? '#e0f2fe' : '#fef3c7',
                        color: r.reportType === 'post' ? '#6d28d9' : r.reportType === 'user' ? '#0369a1' : '#b45309'
                      }}>
                        {r.reportType}
                      </span>
                    </td>

                    {/* Reported Content & Media Thumbnail */}
                    <td style={{ padding: '12px 16px', minWidth: '220px', maxWidth: '300px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {r.reportType === 'post' && (
                          <>
                            {mediaUrl ? (
                              <div
                                style={{
                                  width: '52px',
                                  height: '52px',
                                  borderRadius: '8px',
                                  overflow: 'hidden',
                                  background: '#000',
                                  flexShrink: 0,
                                  position: 'relative',
                                  cursor: 'pointer',
                                  border: '1px solid #e2e8f0'
                                }}
                                onClick={() => setModalMedia({ url: mediaUrl, isVideo })}
                                title="Click to view full media"
                              >
                                {isVideo ? (
                                  <div style={{ width: '100%', height: '100%', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <video src={mediaUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                      <i className="material-icons" style={{ fontSize: '20px', color: '#fff' }}>play_circle</i>
                                    </div>
                                  </div>
                                ) : (
                                  <img src={mediaUrl} alt="Post thumbnail" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                )}
                              </div>
                            ) : (
                              <div style={{
                                width: '52px', height: '52px', borderRadius: '8px',
                                background: '#f1f5f9', display: 'flex', alignItems: 'center',
                                justifyContent: 'center', color: '#94a3b8', flexShrink: 0
                              }}>
                                <i className="material-icons" style={{ fontSize: '22px' }}>image</i>
                              </div>
                            )}
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <Link to={`/posts/${r.referenceId}`} style={{ fontWeight: '600', fontSize: '13px', color: '#2563eb', textDecoration: 'none' }}>
                                Post #{r.referenceId}
                              </Link>
                              {target.caption && (
                                <div style={{
                                  fontSize: '12px', color: '#64748b', overflow: 'hidden',
                                  textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '2px'
                                }} title={target.caption}>
                                  {target.caption}
                                </div>
                              )}
                              {mediaList.length > 1 && (
                                <span style={{ fontSize: '10px', color: '#6366f1', fontWeight: '700' }}>
                                  +{mediaList.length - 1} more media
                                </span>
                              )}
                            </div>
                          </>
                        )}

                        {r.reportType === 'user' && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{
                              width: '36px', height: '36px', borderRadius: '50%',
                              background: '#e0f2fe', display: 'flex', alignItems: 'center',
                              justifyContent: 'center', color: '#0369a1', fontWeight: '700'
                            }}>
                              <i className="material-icons" style={{ fontSize: '18px' }}>person</i>
                            </div>
                            <div>
                              <Link to={`/usersView/${r.referenceId}`} style={{ fontWeight: '600', fontSize: '13px', color: '#2563eb', textDecoration: 'none' }}>
                                User #{r.referenceId}
                              </Link>
                              {target.name && <div style={{ fontSize: '12px', color: '#64748b' }}>{target.name}</div>}
                            </div>
                          </div>
                        )}

                        {r.reportType !== 'post' && r.reportType !== 'user' && (
                          <span style={{ fontSize: '13px', fontWeight: '600', color: '#374151' }}>
                            #{r.referenceId}
                          </span>
                        )}
                      </div>
                    </td>

                    <td style={{ padding: '12px 16px', maxWidth: '220px', fontSize: '13px', color: '#374151' }}>
                      {r.reason}
                    </td>

                    <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
                      <StatusBadge status={r.status} />
                    </td>

                    <td style={{ padding: '12px 16px', color: '#6b7280', fontSize: '13px', whiteSpace: 'nowrap' }}>
                      {formatDate(r.createdAt)}
                    </td>

                    {/* Actions Column with Status Buttons */}
                    <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <Link
                          to={`/reports/${r.id}`}
                          className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1 mb-0"
                          style={{ borderRadius: '6px', padding: '5px 10px', fontSize: '12px', fontWeight: '600' }}
                          title="View Full Report Details"
                        >
                          <i className="material-icons" style={{ fontSize: '16px' }}>visibility</i>
                          View
                        </Link>

                        {canEdit && (
                          <div className="btn-group">
                            {r.status !== 'resolved' && (
                              <button
                                type="button"
                                disabled={statusUpdating === r.id}
                                onClick={() => updateReport(r.id, 'resolved')}
                                className="btn btn-sm btn-outline-success d-inline-flex align-items-center gap-1 mb-0"
                                style={{ borderRadius: '6px', padding: '5px 9px', fontSize: '12px', fontWeight: '600' }}
                                title="Resolve Report"
                              >
                                <i className="material-icons" style={{ fontSize: '15px' }}>check_circle</i>
                                Resolve
                              </button>
                            )}

                            {r.status !== 'rejected' && (
                              <button
                                type="button"
                                disabled={statusUpdating === r.id}
                                onClick={() => updateReport(r.id, 'rejected')}
                                className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1 mb-0 ms-1"
                                style={{ borderRadius: '6px', padding: '5px 9px', fontSize: '12px', fontWeight: '600' }}
                                title="Reject Report"
                              >
                                <i className="material-icons" style={{ fontSize: '15px' }}>cancel</i>
                                Reject
                              </button>
                            )}

                            {r.status !== 'pending' && (
                              <button
                                type="button"
                                disabled={statusUpdating === r.id}
                                onClick={() => updateReport(r.id, 'pending')}
                                className="btn btn-sm btn-outline-warning d-inline-flex align-items-center gap-1 mb-0 ms-1"
                                style={{ borderRadius: '6px', padding: '5px 9px', fontSize: '12px', fontWeight: '600' }}
                                title="Move back to Pending"
                              >
                                <i className="material-icons" style={{ fontSize: '15px' }}>hourglass_empty</i>
                                Pending
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <Pagination page={page} totalPages={data.totalPages} onPage={setPage} />
      </TableCard>

      {/* Lightbox / Video Preview Modal */}
      {modalMedia && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(0,0,0,0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
          onClick={() => setModalMedia(null)}
        >
          <div
            style={{
              position: 'relative',
              maxWidth: '90vw',
              maxHeight: '90vh',
              background: '#0f172a',
              borderRadius: '16px',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setModalMedia(null)}
              style={{
                position: 'absolute',
                top: '12px',
                right: '12px',
                background: 'rgba(0,0,0,0.6)',
                color: '#fff',
                border: 'none',
                borderRadius: '50%',
                width: '36px',
                height: '36px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 10
              }}
            >
              <i className="material-icons" style={{ fontSize: '20px' }}>close</i>
            </button>

            {modalMedia.isVideo ? (
              <video
                src={modalMedia.url}
                controls
                autoPlay
                style={{ maxWidth: '85vw', maxHeight: '80vh', display: 'block' }}
              />
            ) : (
              <img
                src={modalMedia.url}
                alt="Enlarged media"
                style={{ maxWidth: '85vw', maxHeight: '80vh', objectFit: 'contain', display: 'block' }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportsList;
