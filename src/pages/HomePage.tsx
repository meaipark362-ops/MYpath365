import React, { useState, useEffect } from 'react';
import { AppLayout } from '../components/layout/AppLayout';
import { Link, getBasePath } from '../app/router';
import { uiStore } from '../stores/uiStore';
import { useAuthStore } from '../stores/authStore';
import {
  fetchCloudPageBySlug,
  saveCloudPage,
} from '../services/content/supabaseContentService';
import type { PageItem } from '../types/page';
import styles from './HomePage.module.css';

interface PillarItem {
  label: string;
  title: string;
  desc: string;
}

interface ShowcaseProject {
  eyebrow: string;
  title: string;
  desc: string;
  slug: string;
}

interface DomainTile {
  index: string;
  title: string;
  slug: string;
  description: string;
}

interface HomeContentConfig {
  eyebrow: string;
  heroName: string;
  heroSubtitle: string;
  heroLead: string;
  primaryCtaText: string;
  primaryCtaSlug: string;
  noticeText: string;
  teacherBtnText: string;
  modalHeading: string;
  modalDescription: string;
  showPillars: boolean;
  pillars: PillarItem[];
  showProjects: boolean;
  projectsSectionTitle: string;
  projects: ShowcaseProject[];
  showDomains: boolean;
  domainsSectionTitle: string;
  domainsSectionSubtitle: string;
  domains: DomainTile[];
}

const DEFAULT_HOME_CONFIG: HomeContentConfig = {
  eyebrow: 'EMBEDDED & AI SYSTEMS PORTFOLIO',
  heroName: '장민겸.',
  heroSubtitle: '죄송합니 ㅠㅠ 일이 많아서 너무 바빠가지고한번 싹 수정해야하는데 못하고있어요 ㅠㅠ',
  heroLead:
    '임베디드 소프트웨어, 컴퓨터 구조, MCU 및 RTOS 제어 역량을 체계적으로 축적하고 실제 하드웨어 프로토타입으로 증명하는 엔지니어링 워크스페이스입니다.',
  primaryCtaText: '포트폴리오 살펴보기',
  primaryCtaSlug: 'portfolio',
  noticeText: '현재 수정중인 페이지입니다 기록에는 허구가 많습니다. 추후 수정할 예정입니다',
  teacherBtnText: '저희 학교 선생님이시면 이걸 찾으시는거겠죠?',
  modalHeading: '환영 합니다.',
  modalDescription:
    '선생님을 위해 준비된 제출 서류 및 활동 정리 파일입니다.\n아래 버튼을 눌러 파일을 바로 다운로드받으실 수 있습니다.',
  showPillars: true,
  pillars: [
    {
      label: '01 / Architecture',
      title: 'ARM Cortex-M & MCU',
      desc: '레지스터 직접 제어와 하드웨어 인터럽트 설계',
    },
    {
      label: '02 / System OS',
      title: 'FreeRTOS & Linux Kernel',
      desc: '실시간 선점형 태스크 스케줄링과 메모리 계층 분석',
    },
    {
      label: '03 / Intelligence',
      title: 'Robotics & On-Device AI',
      desc: '다축 로봇팔 역기구학 제어와 비전 센서 융합',
    },
  ],
  showProjects: true,
  projectsSectionTitle: '핵심 하드웨어 프로젝트.',
  projects: [
    {
      eyebrow: 'PROJECT 01 · 교내 메이커스 우수상',
      title: 'Arduino 초음파 촉각 햅틱 보조 장치',
      desc: '시각장애인의 안전 보행을 위해 HC-SR04 초음파 센서와 ERM 진동 모터를 결합하여 거리 비례 PWM 햅틱 피드백을 구현했습니다. 논블로킹 타이머 구조로 센서 응답 지연을 최소화했습니다.',
      slug: 'project-arduino-assistive',
    },
    {
      eyebrow: 'PROJECT 02 · RTOS 연구 진행중',
      title: 'STM32F4 & FreeRTOS 4축 로봇팔 비전 시스템',
      desc: 'ARM Cortex-M4 기반 UART 비전 좌표 수신, 역기구학 연산, 4채널 하드웨어 PWM 구동을 독립적인 FreeRTOS 태스크와 Queue로 분리해 실시간 제어를 구현하고 있습니다.',
      slug: 'project-stm32-robot-arm',
    },
  ],
  showDomains: true,
  domainsSectionTitle: '진로 탐색 및 활동 기록.',
  domainsSectionSubtitle: '원하는 영역을 선택하여 세부 활동과 노트를 확인하세요.',
  domains: [
    {
      index: '01',
      title: '01. 진로수업',
      slug: 'career-classes',
      description: '마이크로프로세서·디지털 논리회로 실습, UART/I2C 센서 모둠 과제 및 공학 적성 기록.',
    },
    {
      index: '02',
      title: '02. 진로정보',
      slug: 'career-info',
      description: '펌웨어·RTOS 엔지니어 직무 분석, 전자전기/컴공 진학 전략과 3단계 성장 로드맵.',
    },
    {
      index: '03',
      title: '03. 진로활동',
      slug: 'career-activities',
      description: '로보틱스 동아리 MCU 제어 세미나, ARM 인터럽트 주제탐구 및 교내 경진대회 수상.',
    },
    {
      index: '04',
      title: '04. 독서발자국',
      slug: 'reading-footprint',
      description: '컴퓨터 구조, CPU 파이프라인, 리눅스 커널 메모리 계층을 깊이 탐구한 전공 서적 노트.',
    },
    {
      index: 'PF',
      title: '엔지니어링 포트폴리오',
      slug: 'portfolio',
      description: '회로 설계부터 레지스터 제어, 실시간 스케줄링까지 검증된 핵심 역량과 대표 성과.',
    },
    {
      index: 'AR',
      title: '전체 기록 아카이브',
      slug: 'archive',
      description: '누적된 17건의 학습·탐구·독서 기록을 카테고리별 및 시간순으로 정리한 보관소.',
    },
  ],
};

export const HomePage: React.FC = () => {
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [homeConfig, setHomeConfig] = useState<HomeContentConfig>(DEFAULT_HOME_CONFIG);
  const [isEditingHome, setIsEditingHome] = useState(false);
  const [draft, setDraft] = useState<HomeContentConfig>(DEFAULT_HOME_CONFIG);
  const [isSavingHome, setIsSavingHome] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchCloudPageBySlug('home-ui').then((cloud) => {
      if (!mounted || !cloud) return;
      const custom = (cloud.metadata as { homeConfig?: Partial<HomeContentConfig> } | undefined)
        ?.homeConfig;
      if (custom) {
        const merged: HomeContentConfig = {
          ...DEFAULT_HOME_CONFIG,
          ...custom,
          pillars: Array.isArray(custom.pillars) ? custom.pillars : DEFAULT_HOME_CONFIG.pillars,
          projects: Array.isArray(custom.projects) ? custom.projects : DEFAULT_HOME_CONFIG.projects,
          domains: Array.isArray(custom.domains) ? custom.domains : DEFAULT_HOME_CONFIG.domains,
        };
        setHomeConfig(merged);
        setDraft(merged);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleOpenSearch = () => {
    uiStore.getState().openSearchModal();
  };

  const handleStartEditHome = () => {
    setDraft(JSON.parse(JSON.stringify(homeConfig)));
    setSaveError(null);
    setIsEditingHome(true);
  };

  const handleSaveHome = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSavingHome(true);
    setSaveError(null);

    const nowIso = new Date().toISOString();
    const payloadPage: PageItem = {
      id: 'page-home-ui',
      title: 'HOME UI CONFIG',
      slug: 'home-ui',
      parentId: 'system-internal',
      icon: '',
      coverImage: null,
      order: 999,
      metadata: {
        createdAt: nowIso,
        updatedAt: nowIso,
        author: '장민겸',
        tags: ['home-config'],
        isUnconfirmedMigration: false,
        homeConfig: draft,
      } as PageItem['metadata'],
      blocks: [],
    };

    const res = await saveCloudPage(payloadPage);
    setIsSavingHome(false);

    if (!res.ok) {
      setSaveError(res.error || '저장에 실패했습니다.');
      return;
    }

    setHomeConfig(draft);
    setIsEditingHome(false);
    setSaveNotice('홈 전체 내용이 Supabase에 저장되어 즉시 반영되었습니다.');
    setTimeout(() => setSaveNotice(null), 3500);
  };

  const updatePillar = (idx: number, patch: Partial<PillarItem>) => {
    setDraft((prev) => ({
      ...prev,
      pillars: prev.pillars.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const updateProject = (idx: number, patch: Partial<ShowcaseProject>) => {
    setDraft((prev) => ({
      ...prev,
      projects: prev.projects.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const updateDomain = (idx: number, patch: Partial<DomainTile>) => {
    setDraft((prev) => ({
      ...prev,
      domains: prev.domains.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const basePath = getBasePath();
  const downloadUrl = basePath ? `${basePath}/downloads/10317.hwp` : '/downloads/10317.hwp';

  return (
    <AppLayout hideToc={true}>
      <div className={styles.page}>
        {/* Sticky Save Toolbar when Editing Home */}
        {isEditingHome && isAdmin && (
          <div className={styles.homeEditToolbar}>
            <div className={styles.homeEditToolbarLeft}>
              <span className={styles.liveDot} />
              <span>홈 전체 편집 모드 (모든 영역 수정·추가·삭제·숨김 가능)</span>
            </div>
            <div className={styles.editActions}>
              <button
                type="button"
                className={styles.editCancelBtn}
                onClick={() => setIsEditingHome(false)}
                disabled={isSavingHome}
              >
                취소
              </button>
              <button
                type="button"
                className={styles.editSaveBtn}
                onClick={() => handleSaveHome()}
                disabled={isSavingHome}
              >
                {isSavingHome ? '저장 중...' : '저장 (즉시 반영)'}
              </button>
            </div>
          </div>
        )}

        {saveError && <div className={styles.saveError}>{saveError}</div>}
        {saveNotice && <div className={styles.saveNotice}>{saveNotice}</div>}

        {/* 1. Apple.com/kr Style Hero Section */}
        <section className={styles.heroSection}>
          <div className={styles.heroTopRow}>
            <div className={styles.eyebrow}>{homeConfig.eyebrow}</div>
            {isAdmin && !isEditingHome && (
              <button
                type="button"
                className={styles.homeEditBtn}
                onClick={handleStartEditHome}
              >
                홈 전체 편집
              </button>
            )}
          </div>

          {isEditingHome && isAdmin ? (
            <div className={styles.homeEditForm}>
              <div className={styles.editGroupTitle}>1. 상단 히어로 &amp; 안내 배너</div>
              <label className={styles.editField}>
                <span>상단 영문 라벨</span>
                <input
                  type="text"
                  value={draft.eyebrow}
                  onChange={(e) => setDraft({ ...draft, eyebrow: e.target.value })}
                />
              </label>
              <label className={styles.editField}>
                <span>이름 / 메인 제목</span>
                <input
                  type="text"
                  value={draft.heroName}
                  onChange={(e) => setDraft({ ...draft, heroName: e.target.value })}
                />
              </label>
              <label className={styles.editField}>
                <span>부제 (큰 회색 문구)</span>
                <textarea
                  rows={2}
                  value={draft.heroSubtitle}
                  onChange={(e) => setDraft({ ...draft, heroSubtitle: e.target.value })}
                />
              </label>
              <label className={styles.editField}>
                <span>소개 본문</span>
                <textarea
                  rows={2}
                  value={draft.heroLead}
                  onChange={(e) => setDraft({ ...draft, heroLead: e.target.value })}
                />
              </label>
              <div className={styles.editRow2}>
                <label className={styles.editField}>
                  <span>메인 빨간 버튼 문구</span>
                  <input
                    type="text"
                    value={draft.primaryCtaText}
                    onChange={(e) => setDraft({ ...draft, primaryCtaText: e.target.value })}
                  />
                </label>
                <label className={styles.editField}>
                  <span>메인 버튼 이동 슬러그 (/page/...)</span>
                  <input
                    type="text"
                    value={draft.primaryCtaSlug}
                    onChange={(e) => setDraft({ ...draft, primaryCtaSlug: e.target.value })}
                  />
                </label>
              </div>
              <label className={styles.editField}>
                <span>안내 배너 문구</span>
                <textarea
                  rows={2}
                  value={draft.noticeText}
                  onChange={(e) => setDraft({ ...draft, noticeText: e.target.value })}
                />
              </label>
              <label className={styles.editField}>
                <span>선생님 전용 버튼 문구</span>
                <input
                  type="text"
                  value={draft.teacherBtnText}
                  onChange={(e) => setDraft({ ...draft, teacherBtnText: e.target.value })}
                />
              </label>
              <div className={styles.editRow2}>
                <label className={styles.editField}>
                  <span>환영 모달 제목</span>
                  <input
                    type="text"
                    value={draft.modalHeading}
                    onChange={(e) => setDraft({ ...draft, modalHeading: e.target.value })}
                  />
                </label>
                <label className={styles.editField}>
                  <span>환영 모달 설명</span>
                  <textarea
                    rows={2}
                    value={draft.modalDescription}
                    onChange={(e) => setDraft({ ...draft, modalDescription: e.target.value })}
                  />
                </label>
              </div>
            </div>
          ) : (
            <>
              <h1 className={styles.heroTitle}>
                {homeConfig.heroName}
                <span className={styles.heroSubtitle}>{homeConfig.heroSubtitle}</span>
              </h1>
              <p className={styles.heroLead}>{homeConfig.heroLead}</p>

              <div className={styles.heroActions}>
                <Link to={`/page/${homeConfig.primaryCtaSlug}`} className={styles.pillButton}>
                  {homeConfig.primaryCtaText}
                </Link>
                <button type="button" className={styles.textLinkAction} onClick={handleOpenSearch}>
                  <span>전체 기록 검색하기</span>
                  <span className={styles.chevron} aria-hidden="true">›</span>
                </button>
              </div>

              <div className={styles.noticeBanner}>
                <div className={styles.noticeText}>{homeConfig.noticeText}</div>
                <button
                  type="button"
                  className={styles.teacherLinkButton}
                  onClick={() => setIsModalOpen(true)}
                >
                  <span>{homeConfig.teacherBtnText}</span>
                  <span className={styles.teacherChevron} aria-hidden="true">›</span>
                </button>
              </div>
            </>
          )}
        </section>

        {/* 2. Core Engineering Pillars */}
        {isEditingHome && isAdmin ? (
          <section className={styles.homeEditForm}>
            <div className={styles.editGroupHeader}>
              <div className={styles.editGroupTitle}>2. 핵심 역량 영역 (3단 하이라이트)</div>
              <label className={styles.toggleLabel}>
                <input
                  type="checkbox"
                  checked={draft.showPillars}
                  onChange={(e) => setDraft({ ...draft, showPillars: e.target.checked })}
                />
                <span>홈에 표시</span>
              </label>
            </div>
            {draft.pillars.map((p, idx) => (
              <div key={idx} className={styles.subCardEdit}>
                <div className={styles.subCardHeader}>
                  <span>항목 {idx + 1}</span>
                  <button
                    type="button"
                    className={styles.smallDeleteBtn}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        pillars: prev.pillars.filter((_, i) => i !== idx),
                      }))
                    }
                  >
                    삭제
                  </button>
                </div>
                <div className={styles.editRow2}>
                  <label className={styles.editField}>
                    <span>상단 라벨</span>
                    <input
                      type="text"
                      value={p.label}
                      onChange={(e) => updatePillar(idx, { label: e.target.value })}
                    />
                  </label>
                  <label className={styles.editField}>
                    <span>제목</span>
                    <input
                      type="text"
                      value={p.title}
                      onChange={(e) => updatePillar(idx, { title: e.target.value })}
                    />
                  </label>
                </div>
                <label className={styles.editField}>
                  <span>설명</span>
                  <input
                    type="text"
                    value={p.desc}
                    onChange={(e) => updatePillar(idx, { desc: e.target.value })}
                  />
                </label>
              </div>
            ))}
            <button
              type="button"
              className={styles.smallAddBtn}
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  pillars: [...prev.pillars, { label: '04 / New', title: '새 역량', desc: '설명을 입력하세요' }],
                }))
              }
            >
              + 역량 항목 추가
            </button>
          </section>
        ) : (
          homeConfig.showPillars &&
          homeConfig.pillars.length > 0 && (
            <section className={styles.pillarsSection} aria-label="핵심 엔지니어링 영역">
              <div className={styles.pillarsGrid}>
                {homeConfig.pillars.map((p, idx) => (
                  <div key={idx} className={styles.pillarItem}>
                    <div className={styles.pillarLabel}>{p.label}</div>
                    <h2 className={styles.pillarTitle}>{p.title}</h2>
                    <p className={styles.pillarDesc}>{p.desc}</p>
                  </div>
                ))}
              </div>
            </section>
          )
        )}

        {/* 3. Featured Projects */}
        {isEditingHome && isAdmin ? (
          <section className={styles.homeEditForm}>
            <div className={styles.editGroupHeader}>
              <div className={styles.editGroupTitle}>3. 주요 프로젝트 쇼케이스</div>
              <label className={styles.toggleLabel}>
                <input
                  type="checkbox"
                  checked={draft.showProjects}
                  onChange={(e) => setDraft({ ...draft, showProjects: e.target.checked })}
                />
                <span>홈에 표시</span>
              </label>
            </div>
            <label className={styles.editField}>
              <span>섹션 제목</span>
              <input
                type="text"
                value={draft.projectsSectionTitle}
                onChange={(e) => setDraft({ ...draft, projectsSectionTitle: e.target.value })}
              />
            </label>
            {draft.projects.map((proj, idx) => (
              <div key={idx} className={styles.subCardEdit}>
                <div className={styles.subCardHeader}>
                  <span>프로젝트 카드 {idx + 1}</span>
                  <button
                    type="button"
                    className={styles.smallDeleteBtn}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        projects: prev.projects.filter((_, i) => i !== idx),
                      }))
                    }
                  >
                    삭제
                  </button>
                </div>
                <div className={styles.editRow2}>
                  <label className={styles.editField}>
                    <span>상단 배지 문구</span>
                    <input
                      type="text"
                      value={proj.eyebrow}
                      onChange={(e) => updateProject(idx, { eyebrow: e.target.value })}
                    />
                  </label>
                  <label className={styles.editField}>
                    <span>연결 페이지 슬러그 (/page/...)</span>
                    <input
                      type="text"
                      value={proj.slug}
                      onChange={(e) => updateProject(idx, { slug: e.target.value })}
                    />
                  </label>
                </div>
                <label className={styles.editField}>
                  <span>프로젝트 제목</span>
                  <input
                    type="text"
                    value={proj.title}
                    onChange={(e) => updateProject(idx, { title: e.target.value })}
                  />
                </label>
                <label className={styles.editField}>
                  <span>프로젝트 설명</span>
                  <textarea
                    rows={2}
                    value={proj.desc}
                    onChange={(e) => updateProject(idx, { desc: e.target.value })}
                  />
                </label>
              </div>
            ))}
            <button
              type="button"
              className={styles.smallAddBtn}
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  projects: [
                    ...prev.projects,
                    {
                      eyebrow: 'NEW PROJECT',
                      title: '새 프로젝트 제목',
                      desc: '프로젝트 설명을 입력하세요.',
                      slug: 'portfolio',
                    },
                  ],
                }))
              }
            >
              + 프로젝트 카드 추가
            </button>
          </section>
        ) : (
          homeConfig.showProjects &&
          homeConfig.projects.length > 0 && (
            <section className={styles.sectionBlock}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>{homeConfig.projectsSectionTitle}</h2>
              </div>

              <div className={styles.showcaseGrid}>
                {homeConfig.projects.map((proj, idx) => (
                  <Link key={idx} to={`/page/${proj.slug}`} className={styles.showcaseCard}>
                    <div className={styles.cardEyebrow}>{proj.eyebrow}</div>
                    <h3 className={styles.showcaseTitle}>{proj.title}</h3>
                    <p className={styles.showcaseDesc}>{proj.desc}</p>
                    <div className={styles.cardActionLink}>
                      <span>더 알아보기</span>
                      <span className={styles.chevron} aria-hidden="true">›</span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )
        )}

        {/* 4. Explore by Domain */}
        {isEditingHome && isAdmin ? (
          <section className={styles.homeEditForm}>
            <div className={styles.editGroupHeader}>
              <div className={styles.editGroupTitle}>4. 하단 도메인 타일 카드</div>
              <label className={styles.toggleLabel}>
                <input
                  type="checkbox"
                  checked={draft.showDomains}
                  onChange={(e) => setDraft({ ...draft, showDomains: e.target.checked })}
                />
                <span>홈에 표시</span>
              </label>
            </div>
            <div className={styles.editRow2}>
              <label className={styles.editField}>
                <span>섹션 제목</span>
                <input
                  type="text"
                  value={draft.domainsSectionTitle}
                  onChange={(e) => setDraft({ ...draft, domainsSectionTitle: e.target.value })}
                />
              </label>
              <label className={styles.editField}>
                <span>섹션 부제</span>
                <input
                  type="text"
                  value={draft.domainsSectionSubtitle}
                  onChange={(e) => setDraft({ ...draft, domainsSectionSubtitle: e.target.value })}
                />
              </label>
            </div>
            {draft.domains.map((tile, idx) => (
              <div key={idx} className={styles.subCardEdit}>
                <div className={styles.subCardHeader}>
                  <span>도메인 타일 {idx + 1}</span>
                  <button
                    type="button"
                    className={styles.smallDeleteBtn}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        domains: prev.domains.filter((_, i) => i !== idx),
                      }))
                    }
                  >
                    삭제
                  </button>
                </div>
                <div className={styles.editRow3}>
                  <label className={styles.editField}>
                    <span>번호/코드</span>
                    <input
                      type="text"
                      value={tile.index}
                      onChange={(e) => updateDomain(idx, { index: e.target.value })}
                    />
                  </label>
                  <label className={styles.editField}>
                    <span>제목</span>
                    <input
                      type="text"
                      value={tile.title}
                      onChange={(e) => updateDomain(idx, { title: e.target.value })}
                    />
                  </label>
                  <label className={styles.editField}>
                    <span>연결 슬러그</span>
                    <input
                      type="text"
                      value={tile.slug}
                      onChange={(e) => updateDomain(idx, { slug: e.target.value })}
                    />
                  </label>
                </div>
                <label className={styles.editField}>
                  <span>설명</span>
                  <input
                    type="text"
                    value={tile.description}
                    onChange={(e) => updateDomain(idx, { description: e.target.value })}
                  />
                </label>
              </div>
            ))}
            <button
              type="button"
              className={styles.smallAddBtn}
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  domains: [
                    ...prev.domains,
                    { index: 'NEW', title: '새 타일', slug: 'archive', description: '설명을 입력하세요.' },
                  ],
                }))
              }
            >
              + 도메인 타일 추가
            </button>
          </section>
        ) : (
          homeConfig.showDomains &&
          homeConfig.domains.length > 0 && (
            <section className={styles.sectionBlock}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>{homeConfig.domainsSectionTitle}</h2>
                <p className={styles.sectionSubtitle}>{homeConfig.domainsSectionSubtitle}</p>
              </div>

              <div className={styles.domainGrid}>
                {homeConfig.domains.map((tile, idx) => (
                  <Link key={`${tile.slug}-${idx}`} to={`/page/${tile.slug}`} className={styles.domainTile}>
                    <div className={styles.domainIndex}>{tile.index}</div>
                    <h3 className={styles.domainTitle}>{tile.title}</h3>
                    <p className={styles.domainDesc}>{tile.description}</p>
                    <div className={styles.cardActionLink}>
                      <span>살펴보기</span>
                      <span className={styles.chevron} aria-hidden="true">›</span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )
        )}

        {/* 5. Glassmorphism Welcome Modal */}
        {isModalOpen && (
          <div
            className={styles.modalOverlay}
            onClick={() => setIsModalOpen(false)}
            role="presentation"
          >
            <div
              className={styles.glassCard}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="환영 모달"
            >
              <button
                type="button"
                className={styles.modalCloseButton}
                onClick={() => setIsModalOpen(false)}
                aria-label="닫기"
              >
                ✕
              </button>

              <div className={styles.modalGlowBackground} aria-hidden="true" />

              <div className={styles.modalContent}>
                <div className={styles.rainbowHeading}>{homeConfig.modalHeading}</div>
                <p className={styles.modalDescription} style={{ whiteSpace: 'pre-line' }}>
                  {homeConfig.modalDescription}
                </p>

                <div className={styles.downloadSection}>
                  <a
                    href={downloadUrl}
                    download="10317.hwp"
                    className={styles.downloadButton}
                  >
                    <svg
                      className={styles.downloadIcon}
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span>10317.hwp 다운로드</span>
                  </a>
                  <span className={styles.downloadMeta}>HWP 문서 파일 (9.0 KB)</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
};
