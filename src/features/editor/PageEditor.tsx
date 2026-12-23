import React, { useState } from 'react';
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

const BLOCK_TYPE_OPTIONS: { value: EditableBlockType; label: string }[] = [
  { value: 'paragraph', label: '본문 (문단)' },
  { value: 'heading_1', label: '제목 1 (H1)' },
  { value: 'heading_2', label: '제목 2 (H2)' },
  { value: 'heading_3', label: '제목 3 (H3)' },
  { value: 'bulleted_list_item', label: '글머리 목록' },
  { value: 'numbered_list_item', label: '번호 목록' },
  { value: 'to_do', label: '할 일 (체크박스)' },
  { value: 'callout', label: '콜아웃 (강조 박스)' },
  { value: 'quote', label: '인용구' },
  { value: 'code', label: '코드 블록' },
  { value: 'table', label: '표 (테이블)' },
  { value: 'divider', label: '구분선' },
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

function createNewBlock(type: EditableBlockType = 'paragraph'): ContentBlock {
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
      richText: makeSpan(''),
    } as ContentBlock;
  }
  if (type === 'code') {
    return {
      id,
      type: 'code',
      hasChildren: false,
      language: 'c',
      richText: makeSpan(''),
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
        { cells: [makeSpan('내용 1'), makeSpan('내용 2'), makeSpan('내용 3')] },
      ],
    } as unknown as ContentBlock;
  }
  return {
    id,
    type,
    hasChildren: false,
    richText: makeSpan('', type === 'heading_1' || type === 'heading_2' || type === 'heading_3'),
  } as ContentBlock;
}

export const PageEditor: React.FC<PageEditorProps> = ({
  page,
  onSaveSuccess,
  onCancel,
}) => {
  const [title, setTitle] = useState<string>(page.title);
  const [blocks, setBlocks] = useState<ContentBlock[]>(() =>
    JSON.parse(JSON.stringify(page.blocks || []))
  );
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const updateBlockText = (index: number, nextText: string) => {
    setBlocks((prev) =>
      prev.map((blk, i) => {
        if (i !== index) return blk;
        const isHeading =
          blk.type === 'heading_1' || blk.type === 'heading_2' || blk.type === 'heading_3';
        return {
          ...blk,
          richText: makeSpan(nextText, isHeading),
        } as ContentBlock;
      })
    );
  };

  const updateBlockType = (index: number, nextType: EditableBlockType) => {
    setBlocks((prev) =>
      prev.map((blk, i) => {
        if (i !== index) return blk;
        const existingText = getBlockPlainText(blk);
        const fresh = createNewBlock(nextType);
        fresh.id = blk.id;
        if (nextType !== 'divider' && nextType !== 'table') {
          const isHeading =
            nextType === 'heading_1' || nextType === 'heading_2' || nextType === 'heading_3';
          (fresh as unknown as { richText: RichTextSpan[] }).richText = makeSpan(
            existingText,
            isHeading
          );
        }
        return fresh;
      })
    );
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

  const insertBlockAfter = (index: number) => {
    const next = createNewBlock('paragraph');
    setBlocks((prev) => [...prev.slice(0, index + 1), next, ...prev.slice(index + 1)]);
  };

  const moveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    setBlocks((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const deleteBlock = (index: number) => {
    setBlocks((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg(null);
    const nextPage: PageItem = {
      ...page,
      title: title.trim() || page.title,
      blocks,
    };

    const result = await saveCloudPage(nextPage);
    setSaving(false);

    if (!result.ok || !result.page) {
      setErrorMsg(result.error || '저장에 실패했습니다.');
      return;
    }

    onSaveSuccess(result.page);
  };

  return (
    <div className={styles.editorContainer}>
      {/* Sticky Editor Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <span className={styles.modeBadge}>EDITING MODE</span>
          <span className={styles.toolbarHint}>
            수정 후 저장하면 Supabase에 즉시 반영됩니다.
          </span>
        </div>
        <div className={styles.toolbarActions}>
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
            {saving ? '저장 중...' : '저장 (즉시 반영)'}
          </button>
        </div>
      </div>

      {errorMsg && <div className={styles.errorBanner}>{errorMsg}</div>}

      {/* Title Input */}
      <div className={styles.titleSection}>
        <label className={styles.fieldLabel}>페이지 제목</label>
        <input
          type="text"
          className={styles.titleInput}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="페이지 제목을 입력하세요"
        />
      </div>

      {/* Block List */}
      <div className={styles.blocksList}>
        {blocks.map((block, index) => {
          const textValue = getBlockPlainText(block);
          const isTable = block.type === 'table';
          const isDivider = block.type === 'divider';
          const isTodo = block.type === 'to_do';
          const tableRows = isTable
            ? ((block as unknown as { rows?: TableRowLike[] }).rows || [])
            : [];

          return (
            <div key={block.id} className={styles.blockCard}>
              <div className={styles.blockHeader}>
                <select
                  className={styles.typeSelect}
                  value={block.type}
                  onChange={(e) =>
                    updateBlockType(index, e.target.value as EditableBlockType)
                  }
                  aria-label="블록 유형 선택"
                >
                  {BLOCK_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <div className={styles.blockControls}>
                  <button
                    type="button"
                    className={styles.ctrlBtn}
                    onClick={() => moveBlock(index, -1)}
                    disabled={index === 0}
                    title="위로 이동"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className={styles.ctrlBtn}
                    onClick={() => moveBlock(index, 1)}
                    disabled={index === blocks.length - 1}
                    title="아래로 이동"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className={styles.ctrlBtn}
                    onClick={() => insertBlockAfter(index)}
                    title="아래에 새 블록 추가"
                  >
                    + 추가
                  </button>
                  <button
                    type="button"
                    className={`${styles.ctrlBtn} ${styles.deleteBtn}`}
                    onClick={() => deleteBlock(index)}
                    title="블록 삭제"
                  >
                    삭제
                  </button>
                </div>
              </div>

              {isDivider ? (
                <hr className={styles.dividerPreview} />
              ) : isTable ? (
                <div className={styles.tableEditorWrap}>
                  <table className={styles.editTable}>
                    <tbody>
                      {tableRows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.cells.map((cell, cIdx) => {
                            const cellText = cell.map((s) => s.plainText || '').join('');
                            return (
                              <td key={cIdx} className={styles.editCell}>
                                <input
                                  type="text"
                                  className={`${styles.cellInput} ${
                                    rIdx === 0 ? styles.cellInputHeader : ''
                                  }`}
                                  value={cellText}
                                  onChange={(e) =>
                                    updateTableCell(index, rIdx, cIdx, e.target.value)
                                  }
                                />
                              </td>
                            );
                          })}
                          <td className={styles.rowActionCell}>
                            {rIdx > 0 && (
                              <button
                                type="button"
                                className={styles.rowDelBtn}
                                onClick={() => removeTableRow(index, rIdx)}
                                title="행 삭제"
                              >
                                ✕
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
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
                <div className={styles.blockInputRow}>
                  {isTodo && (
                    <input
                      type="checkbox"
                      className={styles.todoCheck}
                      checked={Boolean((block as { checked?: boolean }).checked)}
                      onChange={() => toggleTodoChecked(index)}
                    />
                  )}
                  <textarea
                    className={`${styles.textArea} ${
                      block.type === 'heading_1'
                        ? styles.textH1
                        : block.type === 'heading_2'
                        ? styles.textH2
                        : block.type === 'heading_3'
                        ? styles.textH3
                        : block.type === 'code'
                        ? styles.textCode
                        : ''
                    }`}
                    rows={block.type === 'code' ? 5 : Math.max(2, Math.ceil(textValue.length / 65))}
                    value={textValue}
                    onChange={(e) => updateBlockText(index, e.target.value)}
                    placeholder="내용을 입력하세요..."
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className={styles.appendBlockBtn}
        onClick={() => setBlocks((prev) => [...prev, createNewBlock('paragraph')])}
      >
        + 새 블록 추가하기
      </button>
    </div>
  );
};
