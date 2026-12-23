import React, { useState, useEffect } from 'react';
import { AppLayout } from '../components/layout/AppLayout';
import { Breadcrumb } from '../components/layout/Breadcrumb';
import { Link, getBasePath } from '../app/router';
import { FavoriteButton } from '../features/favorites/FavoriteButton';
import { PageEditor } from '../features/editor/PageEditor';
import { ContentRenderer } from '../components/content/ContentRenderer';
import { ContentService } from '../services/content/contentService';
import { fetchCloudPageBySlug } from '../services/content/supabaseContentService';
import { userStore } from '../stores/userStore';
import { useAuthStore } from '../stores/authStore';
import { Button, EmptyState, Skeleton } from '../components/ui';
import type { PageItem, PageRegistryItem } from '../types/page';
import type { BreadcrumbItem } from '../types/navigation';
import styles from './ContentPage.module.css';

const contentService = new ContentService();

export interface ContentPageProps {
  params: Record<string, string>;
}

export const ContentPage: React.FC<ContentPageProps> = ({ params }) => {
  const slug = params.slug;
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const [page, setPage] = useState<PageItem | null>(null);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([]);
  const [childPages, setChildPages] = useState<PageRegistryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(false);
    setIsEditing(false);

    contentService
      .getPageBySlug(slug)
      .then(async (foundPage) => {
        if (!isMounted) return;
        let targetPage = foundPage;

        // If not in local registry (e.g. newly created cloud page), try Supabase directly
        if (!targetPage) {
          targetPage = await fetchCloudPageBySlug(slug, true);
          if (!isMounted) return;
        }

        if (!targetPage) {
          setError(true);
          setLoading(false);
          return;
        }

        setPage(targetPage);
        setLoading(false);

        // Record page visit in store
        userStore.getState().recordPageVisit(targetPage.id);

        // Fetch breadcrumbs
        const bc = await contentService.getPageBreadcrumbs(targetPage.id);
        if (isMounted) setBreadcrumbs(bc);

        // Fetch child pages
        const children = await contentService.getChildPages(targetPage.id);
        if (isMounted) setChildPages(children);

        // Fetch latest cloud version from Supabase (if configured)
        const cloudPage = await fetchCloudPageBySlug(slug);
        if (isMounted && cloudPage) {
          setPage(cloudPage);
        }
      })
      .catch(() => {
        if (isMounted) {
          setError(true);
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <AppLayout hideToc={true}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <Skeleton width="180px" height="20px" />
          <Skeleton width="60%" height="40px" />
          <Skeleton width="100%" height="160px" />
          <Skeleton width="90%" height="24px" />
          <Skeleton width="80%" height="24px" />
        </div>
      </AppLayout>
    );
  }

  if (error || !page) {
    return (
      <AppLayout hideToc={true}>
        <EmptyState
          title="페이지를 찾을 수 없습니다"
          description={`'${slug}' 경로에 해당하는 문서를 데이터베이스에서 찾을 수 없습니다.`}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                window.history.pushState({}, '', '/');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }}
            >
              홈으로 돌아가기
            </Button>
          }
        />
      </AppLayout>
    );
  }

  const isUnconfirmed = page.metadata?.isUnconfirmedMigration;

  return (
    <AppLayout currentPage={page}>
      <div className={styles.container}>
        {/* Breadcrumb Navigation */}
        <Breadcrumb items={breadcrumbs} currentPageTitle={page.title} />

        {/* Cover Image if present */}
        {page.coverImage && (
          <div className={styles.coverImageWrapper}>
            <img
              src={page.coverImage}
              alt={page.title}
              className={styles.coverImage}
              loading="lazy"
            />
          </div>
        )}

        {/* Header Area */}
        <header className={styles.headerSection}>
          <div className={styles.titleRow}>
            <div className={styles.titleArea}>
              <h1 className={styles.pageTitle}>{page.title}</h1>
            </div>
            <div className={styles.actionsArea}>
              {isAdmin && !isEditing && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                >
                  편집
                </Button>
              )}
              <FavoriteButton pageId={page.id} showLabel={true} />
            </div>
          </div>

          {saveToast && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '10px',
                background: 'rgba(52, 211, 153, 0.12)',
                border: '1px solid rgba(52, 211, 153, 0.4)',
                color: '#A7F3D0',
                fontSize: '14px',
                fontWeight: 500,
              }}
            >
              {saveToast}
            </div>
          )}

          <div className={styles.metaRow}>
            {page.metadata?.readingTimeMinutes && (
              <span className={styles.metaItem}>
                읽는 시간 약 {page.metadata.readingTimeMinutes}분
              </span>
            )}
            {page.metadata?.updatedAt && (
              <span className={styles.metaItem}>
                최근 수정: {new Date(page.metadata.updatedAt).toLocaleDateString()}
              </span>
            )}
            {page.metadata?.author && (
              <span className={styles.metaItem}>작성자: {page.metadata.author}</span>
            )}
          </div>
        </header>

        {/* Unconfirmed Migration Warning */}
        {isUnconfirmed && (
          <aside className={styles.unconfirmedAlert} role="note">
            <span className={styles.alertBadge}>NOTICE</span>
            <span>
              <strong>알림:</strong> 본 페이지는 Notion 원본 데이터 마이그레이션 예시 구조이며, 실제 원본 파일 투입 시 완전한 내용으로 동기화됩니다.
            </span>
          </aside>
        )}

        {/* Core Content Engine AST Renderer or Notion-style Block Editor */}
        {isEditing && isAdmin ? (
          <PageEditor
            page={page}
            onSaveSuccess={(updated) => {
              setPage(updated);
              setIsEditing(false);
              setSaveToast('Supabase에 저장되어 즉시 반영되었습니다.');
              setTimeout(() => setSaveToast(null), 3500);
            }}
            onCancel={() => setIsEditing(false)}
          />
        ) : (
          <div className={styles.contentBody}>
            <ContentRenderer blocks={page.blocks} />

            {/* Embedded Paper Draft Viewer for '현재 만들고있는 논문' */}
            {(slug === 'doc-1798024857092' || page.title.includes('현재 만들고있는 논문')) && (() => {
              const basePath = getBasePath();
              const paperHtmlUrl = basePath
                ? `${basePath}/downloads/paper/index.html`
                : '/downloads/paper/index.html';
              const paperZipUrl = basePath
                ? `${basePath}/downloads/my-paper-draft.zip`
                : '/downloads/my-paper-draft.zip';

              return (
                <section
                  style={{
                    marginTop: '48px',
                    borderRadius: '16px',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    background: 'var(--bg-surface, #141417)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                      padding: '16px 20px',
                      borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          letterSpacing: '0.08em',
                          color: 'var(--color-red-bright, #FF2919)',
                          marginBottom: '4px',
                        }}
                      >
                        PAPER DRAFT · 첨부 문서
                      </div>
                      <div
                        style={{
                          fontSize: '15px',
                          fontWeight: 600,
                          color: 'var(--text-primary, #F5F5F7)',
                        }}
                      >
                        차세대 입력 패러다임 전환을 위한 보이스필드 기반 워크스페이스 시스템 설계 및 구현 (초본)
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <a
                        href={paperHtmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          padding: '8px 14px',
                          borderRadius: '980px',
                          border: '1px solid rgba(255, 255, 255, 0.16)',
                          background: 'var(--bg-elevated, #1D1D21)',
                          color: '#F5F5F7',
                          fontSize: '13px',
                          fontWeight: 600,
                          textDecoration: 'none',
                        }}
                      >
                        새 창으로 크게 보기
                      </a>
                      <a
                        href={paperZipUrl}
                        download="내꺼_논문_(초본임).zip"
                        style={{
                          padding: '8px 16px',
                          borderRadius: '980px',
                          background: 'var(--color-red, #FF1717)',
                          color: '#FFFFFF',
                          fontSize: '13px',
                          fontWeight: 600,
                          textDecoration: 'none',
                        }}
                      >
                        원본 파일 다운로드
                      </a>
                    </div>
                  </div>
                  <iframe
                    src={paperHtmlUrl}
                    title="논문 초본 뷰어"
                    style={{
                      width: '100%',
                      height: '860px',
                      border: 'none',
                      backgroundColor: '#0C0C0E',
                      display: 'block',
                    }}
                  />
                </section>
              );
            })()}
          </div>
        )}

        {/* Child Pages Navigation */}
        {childPages.length > 0 && (
          <nav className={styles.relatedSection} aria-label="하위 페이지 목록">
            <h2 className={styles.relatedTitle}>
              <span>세부 기록 및 하위 문서 ({childPages.length})</span>
            </h2>
            <div className={styles.childPagesGrid}>
              {childPages.map((child, idx) => (
                <Link
                  key={child.id}
                  to={`/page/${child.slug}`}
                  className={styles.childCard}
                >
                  <div className={styles.childCardLeft}>
                    <span className={styles.childIndex}>{String(idx + 1).padStart(2, '0')}</span>
                    <span className={styles.childTitle}>{child.title}</span>
                  </div>
                  <span className={styles.childArrow} aria-hidden="true">›</span>
                </Link>
              ))}
            </div>
          </nav>
        )}
      </div>
    </AppLayout>
  );
};
