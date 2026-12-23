import React, { useState, useEffect } from 'react';
import { Link, useRouter } from '../../app/router';
import type { NavigationNode } from '../../types/navigation';
import type { PageItem } from '../../types/page';
import { uiStore } from '../../stores/uiStore';
import { useUserStore } from '../../stores/userStore';
import { authStore, useAuthStore } from '../../stores/authStore';
import {
  fetchAllCloudPages,
  saveCloudPage,
  subscribeCloudPagesChanged,
} from '../../services/content/supabaseContentService';
import styles from './Sidebar.module.css';

export interface SidebarProps {
  navigationTree: NavigationNode[];
  isOpen?: boolean;
  onClose?: () => void;
  className?: string;
}

const PREFIX_PATTERN =
  /^(프로젝트\s*\d+\s*:|직업정보\s*:|진학정보\s*:|채용 및 기술동향\s*:|진로 로드맵\s*:|동아리활동\s*:|주제탐구 및 특강\s*:|자격증 및 대회 성과\s*:|독서기록\s*:|모둠활동\s*:|HOME\s*·|PORTFOLIO\s*·|ARCHIVE\s*·)\s*/i;

function formatSidebarTitle(title: string): string {
  const cleaned = title.replace(PREFIX_PATTERN, '').trim();
  return cleaned || title;
}

interface SidebarGroup {
  key: string;
  label: string;
  rootSlug: string;
  items: NavigationNode[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  navigationTree,
  isOpen = true,
  onClose,
  className = '',
}) => {
  const { path, navigate } = useRouter();
  const favorites = useUserStore((s) => s.favorites);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const [cloudPages, setCloudPages] = useState<PageItem[]>([]);
  const [isNewDocOpen, setIsNewDocOpen] = useState<boolean>(false);
  const [newDocTitle, setNewDocTitle] = useState<string>('');
  const [newDocParent, setNewDocParent] = useState<string>('root');
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      fetchAllCloudPages().then((pages) => {
        if (active) setCloudPages(pages);
      });
    };
    load();
    const unsub = subscribeCloudPagesChanged(load);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const staticSlugs = new Set<string>([
    'home',
    'home-ui',
    'career-classes',
    'career-info',
    'career-activities',
    'reading-footprint',
    'portfolio',
    'archive',
    'files-here',
    'career-path-design',
    ...navigationTree.map((n) => n.slug),
  ]);

  const customNodes: NavigationNode[] = cloudPages
    .filter((p) => !staticSlugs.has(p.slug))
    .map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      parentId: p.parentId ?? null,
      order: p.order ?? 99,
      depth: p.parentId ? 1 : 0,
      children: [],
    }));

  const mergedTree: NavigationNode[] = [...navigationTree, ...customNodes];

  const groups: SidebarGroup[] = [
    {
      key: 'HOME',
      label: '홈',
      rootSlug: '',
      items: [],
    },
    {
      key: '01',
      label: '01. 진로수업',
      rootSlug: 'career-classes',
      items: mergedTree.filter(
        (n) => n.parentId === 'cat-career-classes' || n.slug.includes('class') || n.slug.includes('aptitude')
      ).filter((n) => n.slug !== 'career-classes'),
    },
    {
      key: '02',
      label: '02. 진로정보',
      rootSlug: 'career-info',
      items: mergedTree.filter(
        (n) =>
          n.parentId === 'cat-career-info' ||
          n.slug.includes('job') ||
          n.slug.includes('academic') ||
          n.slug.includes('industry') ||
          n.slug.includes('roadmap')
      ).filter((n) => n.slug !== 'career-info'),
    },
    {
      key: '03',
      label: '03. 진로활동',
      rootSlug: 'career-activities',
      items: mergedTree.filter(
        (n) =>
          n.parentId === 'cat-career-activities' ||
          n.slug.includes('project') ||
          n.slug.includes('club') ||
          n.slug.includes('lecture') ||
          n.slug.includes('certifications')
      ).filter((n) => n.slug !== 'career-activities'),
    },
    {
      key: '04',
      label: '04. 독서발자국',
      rootSlug: 'reading-footprint',
      items: mergedTree.filter(
        (n) =>
          n.parentId === 'cat-reading-footprint' ||
          n.slug.includes('book') ||
          n.slug.includes('reading-insights')
      ).filter((n) => n.slug !== 'reading-footprint'),
    },
    {
      key: 'PORTFOLIO',
      label: '포트폴리오',
      rootSlug: 'portfolio',
      items: [],
    },
    {
      key: 'ARCHIVE',
      label: '아카이브',
      rootSlug: 'archive',
      items: [],
    },
    {
      key: 'FILES_HERE',
      label: '파일들 여기있어용!',
      rootSlug: 'files-here',
      items: [],
    },
    {
      key: 'CAREER_PATH_DESIGN',
      label: '진로경로 설계! (이번에 한거)',
      rootSlug: 'career-path-design',
      items: [],
    },
    ...customNodes
      .filter((n) => n.parentId === 'teacher-root')
      .map((n) => ({
        key: `CUSTOM-${n.slug}`,
        label: n.title,
        rootSlug: n.slug,
        items: [],
      })),
  ];

  const topLevelCustomNodes = customNodes.filter((n) => !n.parentId || n.parentId === 'root');

  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [isTeacherSectionOpen, setIsTeacherSectionOpen] = useState<boolean>(false);

  const teacherGroups = groups.filter((g) => g.key !== 'HOME');
  const isInsideTeacherSection = teacherGroups.some(
    (g) =>
      (g.rootSlug && path === `/page/${g.rootSlug}`) ||
      g.items.some((item) => path === `/page/${item.slug}`)
  );

  // Auto-expand the active group (and the parent 학교선생님용 layer) when route changes
  useEffect(() => {
    const activeGroup = teacherGroups.find(
      (g) =>
        (g.rootSlug && path === `/page/${g.rootSlug}`) ||
        g.items.some((item) => path === `/page/${item.slug}`)
    );
    if (activeGroup) {
      setIsTeacherSectionOpen(true);
      if (activeGroup.items.length > 0) {
        setExpandedKeys((prev) => ({
          ...prev,
          [activeGroup.key]: true,
        }));
      }
    }
  }, [path, navigationTree.length]);

  const handleOpenSearch = () => {
    uiStore.getState().openSearchModal();
  };

  const handleItemClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768 && onClose) {
      onClose();
    }
  };

  const toggleGroup = (key: string) => {
    setExpandedKeys((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleCreateDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newDocTitle.trim();
    if (!cleanTitle) return;

    setIsCreating(true);
    setCreateError(null);

    const slug = `doc-${Date.now()}`;
    const parentId = newDocParent === 'root' ? null : newDocParent;
    const nowIso = new Date().toISOString();

    const newPage: PageItem = {
      id: `page-${slug}`,
      title: cleanTitle,
      slug,
      parentId,
      icon: '',
      coverImage: null,
      order: 100 + customNodes.length,
      metadata: {
        createdAt: nowIso,
        updatedAt: nowIso,
        author: '장민겸',
        tags: ['새 문서'],
        readingTimeMinutes: 1,
        isUnconfirmedMigration: false,
      },
      blocks: [
        {
          id: `${slug}-p1`,
          type: 'paragraph',
          hasChildren: false,
          richText: [
            {
              type: 'text',
              plainText: '여기에 내용을 작성하세요. 오른쪽 위 편집 버튼을 눌러 수정할 수 있습니다.',
              annotations: {
                bold: false,
                italic: false,
                strikethrough: false,
                underline: false,
                code: false,
              },
            },
          ],
        },
      ],
    };

    const result = await saveCloudPage(newPage);
    setIsCreating(false);

    if (!result.ok || !result.page) {
      setCreateError(result.error || '새 문서를 생성하지 못했습니다.');
      return;
    }

    setNewDocTitle('');
    setIsNewDocOpen(false);
    if (parentId) {
      setIsTeacherSectionOpen(true);
    }
    if (parentId === 'cat-career-classes') setExpandedKeys((p) => ({ ...p, '01': true }));
    if (parentId === 'cat-career-info') setExpandedKeys((p) => ({ ...p, '02': true }));
    if (parentId === 'cat-career-activities') setExpandedKeys((p) => ({ ...p, '03': true }));
    if (parentId === 'cat-reading-footprint') setExpandedKeys((p) => ({ ...p, '04': true }));
    navigate(`/page/${slug}`);
    handleItemClick();
  };

  const pinnedNodes = navigationTree.filter(
    (n) => favorites.includes(n.id) || favorites.includes(n.slug)
  );

  return (
    <aside
      className={`${styles.sidebar} ${className}`}
      style={{
        display: isOpen ? 'flex' : 'none',
      }}
      role="navigation"
      aria-label="메인 탐색"
    >
      {/* Clean Brand Header */}
      <div className={styles.brandHeader}>
        <Link to="/" className={styles.brandLink} onClick={handleItemClick}>
          <span className={styles.brandMark} />
          <span className={styles.brandTitle}>MyPath365</span>
          <span className={styles.brandOwner}>장민겸</span>
        </Link>
      </div>

      {/* Search Trigger */}
      <div className={styles.searchSection}>
        <button
          type="button"
          className={styles.searchBtn}
          onClick={handleOpenSearch}
          title="문서 및 활동 검색 (Ctrl+K)"
        >
          <div className={styles.searchLeft}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <span>검색</span>
          </div>
          <span className={styles.shortcutKbd}>⌘K</span>
        </button>
      </div>

      {/* Collapsible Navigation Scroll Area */}
      <div className={styles.navScrollArea}>
        {/* Pinned Favorites (shown cleanly when user has favorites) */}
        {pinnedNodes.length > 0 && (
          <div className={styles.pinnedSection}>
            <div className={styles.sectionLabel}>즐겨찾기</div>
            <div className={styles.pinnedList}>
              {pinnedNodes.map((node) => {
                const targetHref = `/page/${node.slug}`;
                const isActive = path === targetHref;
                return (
                  <Link
                    key={`pin-${node.id}`}
                    to={targetHref}
                    className={`${styles.childItem} ${isActive ? styles.itemActive : ''}`}
                    onClick={handleItemClick}
                    title={node.title}
                  >
                    <span className={styles.childTitle}>{formatSidebarTitle(node.title)}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Primary Layered Navigation: 홈 / 학교선생님용 */}
        <div className={styles.sectionHeaderRow}>
          <div className={styles.sectionLabel}>탐색 메뉴</div>
          {isAdmin && (
            <button
              type="button"
              className={styles.newDocTrigger}
              onClick={() => {
                setCreateError(null);
                setIsNewDocOpen(true);
              }}
              title="새 문서 추가"
            >
              + 새 문서
            </button>
          )}
        </div>
        <div className={styles.groupList}>
          {/* 1. 홈 */}
          <div className={styles.groupBlock}>
            <div className={`${styles.groupRow} ${path === '/' ? styles.groupRowActive : ''}`}>
              <Link to="/" className={styles.groupLink} onClick={handleItemClick}>
                <span className={styles.groupLabel}>홈</span>
              </Link>
            </div>
          </div>

          {/* 2. 학교선생님용 (contains all other sections) */}
          <div className={styles.groupBlock}>
            <div
              className={`${styles.groupRow} ${
                isInsideTeacherSection ? styles.groupRowParentActive : ''
              }`}
            >
              <button
                type="button"
                className={styles.teacherToggleBtn}
                onClick={() => setIsTeacherSectionOpen((prev) => !prev)}
                aria-expanded={isTeacherSectionOpen}
                aria-label={`학교선생님용 메뉴 ${isTeacherSectionOpen ? '접기' : '펼치기'}`}
              >
                <span className={styles.groupLabel}>학교선생님용</span>
                <span
                  className={`${styles.expandBtnInline} ${
                    isTeacherSectionOpen ? styles.expandBtnOpen : ''
                  }`}
                  aria-hidden="true"
                >
                  ›
                </span>
              </button>
            </div>

            {isTeacherSectionOpen && (
              <div className={styles.teacherNestedList}>
                {teacherGroups.map((group) => {
                  const targetHref = group.rootSlug ? `/page/${group.rootSlug}` : '/';
                  const isRootActive = path === targetHref;
                  const hasChildren = group.items.length > 0;
                  const isChildActive = group.items.some((item) => path === `/page/${item.slug}`);
                  const isExpanded = Boolean(expandedKeys[group.key]);

                  return (
                    <div key={group.key} className={styles.groupBlock}>
                      <div
                        className={`${styles.groupRow} ${styles.nestedGroupRow} ${
                          isRootActive
                            ? styles.groupRowActive
                            : isChildActive
                            ? styles.groupRowParentActive
                            : ''
                        }`}
                      >
                        <Link
                          to={targetHref}
                          className={styles.groupLink}
                          onClick={() => {
                            if (hasChildren && !isExpanded) {
                              setExpandedKeys((prev) => ({ ...prev, [group.key]: true }));
                            }
                            handleItemClick();
                          }}
                        >
                          <span className={styles.nestedGroupLabel}>{group.label}</span>
                        </Link>

                        {hasChildren && (
                          <button
                            type="button"
                            className={`${styles.expandBtn} ${isExpanded ? styles.expandBtnOpen : ''}`}
                            onClick={() => toggleGroup(group.key)}
                            aria-label={`${group.label} 하위 메뉴 ${isExpanded ? '접기' : '펼치기'}`}
                            aria-expanded={isExpanded}
                          >
                            <span aria-hidden="true">›</span>
                          </button>
                        )}
                      </div>

                      {hasChildren && isExpanded && (
                        <div className={styles.childrenList}>
                          {group.items.map((node) => {
                            const childHref = `/page/${node.slug}`;
                            const isActive = path === childHref;
                            return (
                              <Link
                                key={node.id}
                                to={childHref}
                                className={`${styles.childItem} ${isActive ? styles.itemActive : ''}`}
                                onClick={handleItemClick}
                                title={node.title}
                              >
                                <span className={styles.childTitle}>{formatSidebarTitle(node.title)}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. 최상위 사용자 추가 문서 (학교선생님용 바깥) */}
          {topLevelCustomNodes.map((node) => {
            const targetHref = `/page/${node.slug}`;
            const isActive = path === targetHref;
            return (
              <div key={`top-${node.slug}`} className={styles.groupBlock}>
                <div className={`${styles.groupRow} ${isActive ? styles.groupRowActive : ''}`}>
                  <Link
                    to={targetHref}
                    className={styles.groupLink}
                    onClick={handleItemClick}
                    title={node.title}
                  >
                    <span className={styles.groupLabel}>{node.title}</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Minimalist Dock */}
      <div className={styles.bottomDock}>
        <Link to="/" className={styles.dockIconBtn} title="홈" onClick={handleItemClick}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          </svg>
        </Link>
        <button type="button" className={styles.dockIconBtn} onClick={handleOpenSearch} title="검색 (⌘K)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </button>
        <Link to="/favorites" className={styles.dockIconBtn} title="즐겨찾기" onClick={handleItemClick}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        </Link>
        <Link to="/settings" className={styles.dockIconBtn} title="환경설정" onClick={handleItemClick}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </Link>
        <button
          type="button"
          className={styles.dockIconBtn}
          onClick={() => authStore.getState().openAuthModal()}
          title={isAdmin ? '관리자 편집 모드 (인증됨)' : '관리자 로그인'}
          style={isAdmin ? { color: 'var(--color-red-bright, #FF2919)' } : undefined}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            {isAdmin ? (
              <path d="M7 11V7a5 5 0 0 1 9.9-1" />
            ) : (
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            )}
          </svg>
        </button>
      </div>

      {/* New Document Modal (Admin Only) */}
      {isNewDocOpen && (
        <div
          className={styles.newDocOverlay}
          onClick={() => setIsNewDocOpen(false)}
          role="presentation"
        >
          <div
            className={styles.newDocModal}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="새 문서 만들기"
          >
            <h3 className={styles.newDocTitle}>새 문서 만들기</h3>
            <form onSubmit={handleCreateDocument} className={styles.newDocForm}>
              {createError && <div className={styles.newDocError}>{createError}</div>}
              <label className={styles.newDocField}>
                <span>문서 제목</span>
                <input
                  type="text"
                  className={styles.newDocInput}
                  placeholder="예: 2학년 프로젝트 기록"
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  autoFocus
                  required
                />
              </label>
              <label className={styles.newDocField}>
                <span>추가할 위치</span>
                <select
                  className={styles.newDocInput}
                  value={newDocParent}
                  onChange={(e) => setNewDocParent(e.target.value)}
                >
                  <option value="root">최상위 메뉴 (학교선생님용 바깥)</option>
                  <option value="teacher-root">학교선생님용 (안쪽)</option>
                  <option value="cat-career-classes">01. 진로수업 하위</option>
                  <option value="cat-career-info">02. 진로정보 하위</option>
                  <option value="cat-career-activities">03. 진로활동 하위</option>
                  <option value="cat-reading-footprint">04. 독서발자국 하위</option>
                </select>
              </label>
              <div className={styles.newDocActions}>
                <button
                  type="button"
                  className={styles.newDocCancelBtn}
                  onClick={() => setIsNewDocOpen(false)}
                >
                  취소
                </button>
                <button
                  type="submit"
                  className={styles.newDocSubmitBtn}
                  disabled={isCreating}
                >
                  {isCreating ? '생성 중...' : '문서 만들기'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </aside>
  );
};
