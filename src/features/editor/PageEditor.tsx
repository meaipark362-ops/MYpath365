import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { PageItem } from '../../types/page';
import type { ContentBlock, RichTextSpan } from '../../types/block';
import { saveCloudPage } from '../../services/content/supabaseContentService';
import styles from './PageEditor.module.css';

export interface PageEditorProps {
  page: PageItem;
  onSaveSuccess: (updatedPage: PageItem) => void;
  onCancel: () => void;
}

type EditableBlockType =
  | 'paragraph'
  | 'heading_1'
  | 'heading_2'
  | 'heading_3'
  | 'bulleted_list_item'
  | 'numbered_list_item'
  | 'to_do'
  | 'callout'
  | 'quote'
  | 'code'
  | 'divider'
  | 'table';

interface TableRowLike {
  cells: RichTextSpan[][];
}

interface SlashOption {
  type: EditableBlockType;
  label: string;
  hint: string;
  badge: string;
}

const SLASH_OPTIONS: SlashOption[] = [
  { type: 'paragraph', label: '본문', hint: '일반 텍스트 문단', badge: 'T' },
  { type: 'heading_1', label: '제목 1', hint: '큰 섹션 제목 (# )', badge: 'H1' },
  { type: 'heading_2', label: '제목 2', hint: '중간 제목 (## )', badge: 'H2' },
  { type: 'heading_3', label: '제목 3', hint: '작은 제목 (### )', badge: 'H3' },
  { type: 'bulleted_list_item', label: '글머리 목록', hint: '간단한 목록 (- )', badge: '•' },
  { type: 'numbered_list_item', label: '번호 목록', hint: '순서 있는 목록 (1. )', badge: '1.' },
  { type: 'to_do', label: '할 일 목록', hint: '체크박스 ([] )', badge: '✓' },
  { type: 'callout', label: '콜아웃', hint: '강조 박스', badge: '!' },
  { type: 'quote', label: '인용구', hint: '인용 텍스트 (> )', badge: '”' },
  { type: 'code', label: '코드', hint: '소스 코드 블록', badge: '</>' },
  { type: 'table', label: '표', hint: '행·열 테이블', badge: '⊞' },
  { type: 'divider', label: '구분선', hint: '시각적 구분선 (---)', badge: '—' },
];

function makeSpan(text: string, bold = false): RichTextSpan[] {
  return [
    {
      type: 'text',
      plainText: text,
      annotations: {
        bold,
        italic: false,
        strikethrough: false,
        underline: false,
        code: false,
      },
    },
  ];
}

function getBlockPlainText(block: ContentBlock): string {
  const b = block as unknown as { richText?: RichTextSpan[] };
  if (!Array.isArray(b.richText)) return '';
  return b.richText.map((s) => s.plainText || '').join('');
}

function createNewBlock(type: EditableBlockType = 'paragraph', initialText = ''): ContentBlock {
  const id = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  if (type === 'divider') {
    return { id, type: 'divider', hasChildren: false } as ContentBlock;
  }
  if (type === 'to_do') {
    return {
      id,
      type: 'to_do',
      hasChildren: false,
      checked: false,
      richText: makeSpan(initialText),
    } as ContentBlock;
  }
  if (type === 'code') {
    return {
      id,
      type: 'code',
      hasChildren: false,
      language: 'c',
      richText: makeSpan(initialText),
    } as ContentBlock;
  }
  if (type === 'table') {
    return {
      id,
      type: 'table',
      hasChildren: false,
      tableWidth: 3,
      hasColumnHeader: true,
      hasRowHeader: false,
      rows: [
        { cells: [makeSpan('항목 1', true), makeSpan('항목 2', true), makeSpan('항목 3', true)] },
        { cells: [makeSpan(''), makeSpan(''), makeSpan('')] },
      ],
    } as unknown as ContentBlock;
  }
  const isHeading = type === 'heading_1' || type === 'heading_2' || type === 'heading_3';
  return {
    id,
    type,
    hasChildren: false,
    richText: makeSpan(initialText, isHeading),
  } as ContentBlock;
}

function getPlaceholder(type: string): string {
  switch (type) {
    case 'heading_1':
      return '제목 1';
    case 'heading_2':
      return '제목 2';
    case 'heading_3':
      return '제목 3';
    case 'bulleted_list_item':
    case 'numbered_list_item':
      return '목록 항목';
    case 'to_do':
      return '할 일';
    case 'quote':
      return '인용문';
    case 'callout':
      return '강조할 내용을 입력하세요...';
    case 'code':
      return '코드를 입력하세요...';
    default:
      return "명령어를 사용하려면 '/'를 입력하세요";
  }
}

function autoResize(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

export const PageEditor: React.FC<PageEditorProps> = ({
  page,
  onSaveSuccess,
  onCancel,
}) => {
  const [title, setTitle] = useState<string>(page.title);
  const [blocks, setBlocks] = useState<ContentBlock[]>(() => {
    const cloned = JSON.parse(JSON.stringify(page.blocks || [])) as ContentBlock[];
    return cloned.length > 0 ? cloned : [createNewBlock('paragraph')];
  });
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [slashBlockId, setSlashBlockId] = useState<string | null>(null);
  const [slashQuery, setSlashQuery] = useState<string>('');
  const [slashIndex, setSlashIndex] = useState<number>(0);

  const textareaRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());
  const pendingFocusId = useRef<string | null>(null);

  useEffect(() => {
    if (pendingFocusId.current) {
      const target = textareaRefs.current.get(pendingFocusId.current);
      if (target) {
        target.focus();
        const len = target.value.length;
        target.setSelectionRange(len, len);
      }
      pendingFocusId.current = null;
    }
    textareaRefs.current.forEach((el) => autoResize(el));
  }, [blocks]);

  const filteredSlashOptions = SLASH_OPTIONS.filter((opt) => {
    if (!slashQuery) return true;
    const q = slashQuery.toLowerCase();
    return (
      opt.label.toLowerCase().includes(q) ||
      opt.type.toLowerCase().includes(q) ||
      opt.hint.toLowerCase().includes(q)
    );
  });

  const setTextareaRef = useCallback((id: string) => (el: HTMLTextAreaElement | null) => {
    if (el) {
      textareaRefs.current.set(id, el);
      autoResize(el);
    } else {
      textareaRefs.current.delete(id);
    }
  }, []);

  const convertBlockType = (index: number, nextType: EditableBlockType, overrideText?: string) => {
    setBlocks((prev) =>
      prev.map((blk, i) => {
        if (i !== index) return blk;
        const text = overrideText !== undefined ? overrideText : getBlockPlainText(blk);
        const fresh = createNewBlock(nextType, text);
        fresh.id = blk.id;
        pendingFocusId.current = fresh.id;
        return fresh;
      })
    );
    setSlashBlockId(null);
    setSlashQuery('');
    setSlashIndex(0);
  };

  const handleTextChange = (index: number, block: ContentBlock, rawValue: string) => {
    // Markdown shortcuts (only when starting a paragraph or list)
    if (block.type === 'paragraph') {
      if (rawValue === '# ') return convertBlockType(index, 'heading_1', '');
      if (rawValue === '## ') return convertBlockType(index, 'heading_2', '');
      if (rawValue === '### ') return convertBlockType(index, 'heading_3', '');
      if (rawValue === '- ' || rawValue === '* ') return convertBlockType(index, 'bulleted_list_item', '');
      if (rawValue === '1. ') return convertBlockType(index, 'numbered_list_item', '');
      if (rawValue === '> ') return convertBlockType(index, 'quote', '');
      if (rawValue === '[] ' || rawValue === '[ ] ') return convertBlockType(index, 'to_do', '');
      if (rawValue === '---') {
        convertBlockType(index, 'divider', '');
        const after = createNewBlock('paragraph');
        setBlocks((prev) => [...prev.slice(0, index + 1), after, ...prev.slice(index + 1)]);
        pendingFocusId.current = after.id;
        return;
      }
    }

    // Slash menu detection
    if (rawValue.startsWith('/') && block.type !== 'code') {
      setSlashBlockId(block.id);
      setSlashQuery(rawValue.slice(1));
      setSlashIndex(0);
    } else if (slashBlockId === block.id) {
      setSlashBlockId(null);
      setSlashQuery('');
    }

    setBlocks((prev) =>
      prev.map((blk, i) => {
        if (i !== index) return blk;
        const isHeading =
          blk.type === 'heading_1' || blk.type === 'heading_2' || blk.type === 'heading_3';
        return {
          ...blk,
          richText: makeSpan(rawValue, isHeading),
        } as ContentBlock;
      })
    );
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    index: number,
    block: ContentBlock
  ) => {
    // Slash menu keyboard navigation
    if (slashBlockId === block.id && filteredSlashOptions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((prev) => (prev + 1) % filteredSlashOptions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((prev) => (prev - 1 + filteredSlashOptions.length) % filteredSlashOptions.length);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = filteredSlashOptions[slashIndex];
        if (chosen) {
          convertBlockType(index, chosen.type, '');
          if (chosen.type === 'divider') {
            const next = createNewBlock('paragraph');
            setBlocks((prev) => [...prev.slice(0, index + 1), next, ...prev.slice(index + 1)]);
            pendingFocusId.current = next.id;
          }
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashBlockId(null);
        setSlashQuery('');
        return;
      }
    }

    // Enter creates new block below (Shift+Enter inserts newline, code block inserts newline)
    if (e.key === 'Enter' && !e.shiftKey && block.type !== 'code') {
      e.preventDefault();
      const continueType: EditableBlockType =
        block.type === 'bulleted_list_item' ||
        block.type === 'numbered_list_item' ||
        block.type === 'to_do'
          ? (block.type as EditableBlockType)
          : 'paragraph';

      // Pressing Enter on an empty list item exits list to paragraph
      if (continueType !== 'paragraph' && getBlockPlainText(block).trim() === '') {
        convertBlockType(index, 'paragraph', '');
        return;
      }

      const nextBlock = createNewBlock(continueType);
      setBlocks((prev) => [...prev.slice(0, index + 1), nextBlock, ...prev.slice(index + 1)]);
      pendingFocusId.current = nextBlock.id;
      return;
    }

    // Backspace on empty block deletes block and focuses previous
    if (e.key === 'Backspace' && getBlockPlainText(block) === '' && blocks.length > 1) {
      e.preventDefault();
      const prevBlock = blocks[index - 1];
      setBlocks((prev) => prev.filter((_, i) => i !== index));
      if (prevBlock) {
        pendingFocusId.current = prevBlock.id;
      }
      return;
    }

    // ArrowUp / ArrowDown across blocks
    if (e.key === 'ArrowUp' && e.currentTarget.selectionStart === 0 && index > 0) {
      const prevBlock = blocks[index - 1];
      if (prevBlock) pendingFocusId.current = prevBlock.id;
    }
    if (
      e.key === 'ArrowDown' &&
      e.currentTarget.selectionEnd === e.currentTarget.value.length &&
      index < blocks.length - 1
    ) {
      const nextBlock = blocks[index + 1];
      if (nextBlock) pendingFocusId.current = nextBlock.id;
    }
  };

  const insertBlockAfter = (index: number, openSlash = false) => {
    const next = createNewBlock('paragraph', openSlash ? '/' : '');
    setBlocks((prev) => [...prev.slice(0, index + 1), next, ...prev.slice(index + 1)]);
    pendingFocusId.current = next.id;
    if (openSlash) {
      setSlashBlockId(next.id);
      setSlashQuery('');
      setSlashIndex(0);
    }
  };

  const deleteBlock = (index: number) => {
    if (blocks.length <= 1) {
      convertBlockType(0, 'paragraph', '');
      return;
    }
    setBlocks((prev) => prev.filter((_, i) => i !== index));
  };

  const moveBlock = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= blocks.length) return;
    setBlocks((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const toggleTodoChecked = (index: number) => {
    setBlocks((prev) =>
      prev.map((blk, i) => {
        if (i !== index || blk.type !== 'to_do') return blk;
        return { ...blk, checked: !blk.checked } as ContentBlock;
      })
    );
  };

  const updateTableCell = (
    blockIndex: number,
    rowIndex: number,
    colIndex: number,
    value: string
  ) => {
    setBlocks((prev) =>
      prev.map((blk, i) => {
        if (i !== blockIndex) return blk;
        const raw = blk as unknown as { rows?: TableRowLike[] };
        const rows = (raw.rows || []).map((row, rIdx) => {
          if (rIdx !== rowIndex) return row;
          return {
            cells: row.cells.map((cell, cIdx) =>
              cIdx === colIndex ? makeSpan(value, rIdx === 0) : cell
            ),
          };
        });
        return { ...blk, rows } as unknown as ContentBlock;
      })
    );
  };

  const addTableRow = (blockIndex: number) => {
    setBlocks((prev) =>
      prev.map((blk, i) => {
        if (i !== blockIndex) return blk;
        const raw = blk as unknown as { rows?: TableRowLike[] };
        const rows = raw.rows || [];
        const colCount = rows[0]?.cells?.length || 3;
        const newRow: TableRowLike = {
          cells: Array.from({ length: colCount }, () => makeSpan('')),
        };
        return { ...blk, rows: [...rows, newRow] } as unknown as ContentBlock;
      })
    );
  };

  const removeTableRow = (blockIndex: number, rowIndex: number) => {
    setBlocks((prev) =>
      prev.map((blk, i) => {
        if (i !== blockIndex) return blk;
        const raw = blk as unknown as { rows?: TableRowLike[] };
        const rows = (raw.rows || []).filter((_, rIdx) => rIdx !== rowIndex);
        return { ...blk, rows } as unknown as ContentBlock;
      })
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg(null);
    const cleanedBlocks = blocks.filter((b) => b.type === 'divider' || b.type === 'table' || true);
    const nextPage: PageItem = {
      ...page,
      title: title.trim() || page.title,
      blocks: cleanedBlocks,
    };

    const result = await saveCloudPage(nextPage);
    setSaving(false);

    if (!result.ok || !result.page) {
      setErrorMsg(result.error || '저장에 실패했습니다.');
      return;
    }

    onSaveSuccess(result.page);
  };

  let numberedCounter = 0;

  return (
    <div className={styles.notionEditor}>
      {/* Floating Minimal Top Bar */}
      <div className={styles.floatingBar}>
        <div className={styles.statusGroup}>
          <span className={styles.liveDot} aria-hidden="true" />
          <span className={styles.statusText}>편집 모드 · Enter 새 줄 · / 명령어</span>
        </div>
        <div className={styles.barActions}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={onCancel}
            disabled={saving}
          >
            취소
          </button>
          <button
            type="button"
            className={styles.saveBtn}
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? '저장 중...' : '저장'}
          </button>
        </div>
      </div>

      {errorMsg && <div className={styles.errorBanner}>{errorMsg}</div>}

      {/* Seamless Page Title */}
      <input
        type="text"
        className={styles.pageTitleInput}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="제목 없음"
      />

      {/* Seamless Notion Document Canvas */}
      <div className={styles.canvas}>
        {blocks.map((block, index) => {
          const textValue = getBlockPlainText(block);
          const isSlashOpen = slashBlockId === block.id;
          const isFocused = activeBlockId === block.id;

          if (block.type === 'numbered_list_item') {
            numberedCounter += 1;
          } else {
            numberedCounter = 0;
          }

          const rowClass = [
            styles.blockRow,
            isFocused ? styles.blockRowActive : '',
            block.type === 'callout' ? styles.calloutWrap : '',
            block.type === 'quote' ? styles.quoteWrap : '',
            block.type === 'code' ? styles.codeWrap : '',
            block.type === 'heading_2' ? styles.heading2Wrap : '',
          ]
            .filter(Boolean)
            .join(' ');

          const inputClass = [
            styles.blockInput,
            block.type === 'heading_1' ? styles.h1 : '',
            block.type === 'heading_2' ? styles.h2 : '',
            block.type === 'heading_3' ? styles.h3 : '',
            block.type === 'code' ? styles.codeInput : '',
            block.type === 'to_do' && (block as { checked?: boolean }).checked
              ? styles.todoDone
              : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <div
              key={block.id}
              className={rowClass}
              onMouseEnter={() => setActiveBlockId(block.id)}
              onMouseLeave={() => {
                if (!isSlashOpen) setActiveBlockId(null);
              }}
            >
              {/* Left Notion Hover Gutter */}
              <div className={styles.gutter}>
                <button
                  type="button"
                  className={styles.gutterBtn}
                  onClick={() => insertBlockAfter(index, true)}
                  title="아래에 블록 추가 (/)"
                >
                  +
                </button>
                <button
                  type="button"
                  className={styles.gutterBtn}
                  onClick={() => moveBlock(index, -1)}
                  disabled={index === 0}
                  title="위로 이동"
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={styles.gutterBtn}
                  onClick={() => moveBlock(index, 1)}
                  disabled={index === blocks.length - 1}
                  title="아래로 이동"
                >
                  ↓
                </button>
                <button
                  type="button"
                  className={`${styles.gutterBtn} ${styles.gutterDelete}`}
                  onClick={() => deleteBlock(index)}
                  title="삭제"
                >
                  ×
                </button>
              </div>

              {/* Block Body */}
              <div className={styles.blockContent}>
                {block.type === 'divider' ? (
                  <hr className={styles.divider} />
                ) : block.type === 'table' ? (
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <tbody>
                        {((block as unknown as { rows?: TableRowLike[] }).rows || []).map(
                          (row, rIdx) => (
                            <tr key={rIdx}>
                              {row.cells.map((cell, cIdx) => (
                                <td key={cIdx} className={styles.td}>
                                  <input
                                    type="text"
                                    className={`${styles.cellInput} ${
                                      rIdx === 0 ? styles.cellHeader : ''
                                    }`}
                                    value={cell.map((s) => s.plainText || '').join('')}
                                    onChange={(e) =>
                                      updateTableCell(index, rIdx, cIdx, e.target.value)
                                    }
                                  />
                                </td>
                              ))}
                              <td className={styles.tdAction}>
                                {rIdx > 0 && (
                                  <button
                                    type="button"
                                    className={styles.rowDelBtn}
                                    onClick={() => removeTableRow(index, rIdx)}
                                    title="행 삭제"
                                  >
                                    ×
                                  </button>
                                )}
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                    <button
                      type="button"
                      className={styles.addRowBtn}
                      onClick={() => addTableRow(index)}
                    >
                      + 행 추가
                    </button>
                  </div>
                ) : (
                  <div className={styles.inlineRow}>
                    {block.type === 'bulleted_list_item' && (
                      <span className={styles.bulletDot} aria-hidden="true" />
                    )}
                    {block.type === 'numbered_list_item' && (
                      <span className={styles.numberMark} aria-hidden="true">
                        {numberedCounter}.
                      </span>
                    )}
                    {block.type === 'to_do' && (
                      <input
                        type="checkbox"
                        className={styles.todoCheckbox}
                        checked={Boolean((block as { checked?: boolean }).checked)}
                        onChange={() => toggleTodoChecked(index)}
                      />
                    )}
                    <textarea
                      ref={setTextareaRef(block.id)}
                      rows={1}
                      className={inputClass}
                      value={textValue}
                      placeholder={isFocused ? getPlaceholder(block.type) : ''}
                      onFocus={() => setActiveBlockId(block.id)}
                      onChange={(e) => handleTextChange(index, block, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, index, block)}
                    />
                  </div>
                )}

                {/* Notion Slash Command Popup */}
                {isSlashOpen && (
                  <div className={styles.slashMenu} role="listbox">
                    <div className={styles.slashMenuTitle}>기본 블록</div>
                    {filteredSlashOptions.length === 0 ? (
                      <div className={styles.slashEmpty}>일치하는 블록이 없습니다</div>
                    ) : (
                      filteredSlashOptions.map((opt, optIdx) => (
                        <button
                          key={opt.type}
                          type="button"
                          className={`${styles.slashItem} ${
                            optIdx === slashIndex ? styles.slashItemActive : ''
                          }`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            convertBlockType(index, opt.type, '');
                            if (opt.type === 'divider') {
                              const next = createNewBlock('paragraph');
                              setBlocks((prev) => [
                                ...prev.slice(0, index + 1),
                                next,
                                ...prev.slice(index + 1),
                              ]);
                              pendingFocusId.current = next.id;
                            }
                          }}
                        >
                          <span className={styles.slashBadge}>{opt.badge}</span>
                          <span className={styles.slashText}>
                            <span className={styles.slashLabel}>{opt.label}</span>
                            <span className={styles.slashHint}>{opt.hint}</span>
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Click bottom area to add a new paragraph just like Notion */}
        <div
          className={styles.emptyTail}
          onClick={() => insertBlockAfter(blocks.length - 1, false)}
        >
          클릭해서 계속 작성하기...
        </div>
      </div>
    </div>
  );
};
