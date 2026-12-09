import React from 'react';
import { AppLayout } from '../components/layout/AppLayout';
import { getBasePath } from '../app/router';
import styles from './HomePage.module.css';

export const FilesPage: React.FC = () => {
  const basePath = getBasePath();
  const pdf1Url = basePath
    ? `${basePath}/downloads/career-aptitude-result.pdf`
    : '/downloads/career-aptitude-result.pdf';
  const pdf2Url = basePath
    ? `${basePath}/downloads/career-path-design.pdf`
    : '/downloads/career-path-design.pdf';

  return (
    <AppLayout hideToc={true}>
      <div className={styles.page}>
        <section className={styles.heroSection}>
          <div className={styles.eyebrow}>FILES &amp; DOCUMENTS</div>
          <h1 className={styles.heroTitle}>
            파일들 여기있어용!
            <span className={styles.heroSubtitle}>
              아래 버튼을 클릭하시면 진로심리검사 결과표와 진로 경로 설계 PDF 파일을 바로 다운로드하실 수 있습니다.
            </span>
          </h1>
        </section>

        <section className={styles.sectionBlock}>
          <div className={styles.domainGrid}>
            <div className={styles.domainTile}>
              <div className={styles.domainIndex}>PDF 01</div>
              <h2 className={styles.domainTitle}>커리어넷 직업적성검사 결과표</h2>
              <p className={styles.domainDesc}>
                장민겸 학생의 커리어넷 중·고등학생용 직업적성검사 전체 결과 리포트 (18페이지 · 1.3 MB)
              </p>
              <a
                href={pdf1Url}
                download="커리어넷_직업적성검사_결과표.pdf"
                className={styles.downloadButton}
                style={{ alignSelf: 'flex-start', marginTop: '8px' }}
              >
                <svg
                  className={styles.downloadIcon}
                  width="18"
                  height="18"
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
                <span>직업적성검사 결과표 다운로드</span>
              </a>
            </div>

            <div className={styles.domainTile}>
              <div className={styles.domainIndex}>PDF 02</div>
              <h2 className={styles.domainTitle}>나의 진로 경로 설계</h2>
              <p className={styles.domainDesc}>
                경기오산소프트웨어고등학교 진로와 직업 · 장민겸의 진로 경로 설계 문서 (3페이지 · 640 KB)
              </p>
              <a
                href={pdf2Url}
                download="나의_진로_경로_설계.pdf"
                className={styles.downloadButton}
                style={{ alignSelf: 'flex-start', marginTop: '8px' }}
              >
                <svg
                  className={styles.downloadIcon}
                  width="18"
                  height="18"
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
                <span>진로 경로 설계 다운로드</span>
              </a>
            </div>
          </div>
        </section>
      </div>
    </AppLayout>
  );
};

