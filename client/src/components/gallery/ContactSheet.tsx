import { useCallback, useMemo } from 'react';
import { FixedSizeGrid } from 'react-window';
import AutoSizer from 'react-virtualized-auto-sizer';
import { useExtractionStore } from '../../stores/useExtractionStore';
import { useUIStore } from '../../stores/useUIStore';
import { ContactSheetCell } from './ContactSheetCell';
import { FilmGrainOverlay } from './FilmGrainOverlay';

const GAP = 8;
const MIN_COLS_MOBILE = 2;
const MIN_COLS_DESKTOP = 4;

export function ContactSheet() {
  const { downloaded } = useExtractionStore();
  const { setViewMode, selectImage } = useUIStore();

  const handleClick = useCallback(
    (index: number) => {
      selectImage(index);
      setViewMode('polaroid');
    },
    [selectImage, setViewMode]
  );

  const images = useMemo(() => downloaded, [downloaded]);

  if (images.length === 0) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center p-6">
        <div className="text-center">
          <p className="font-mono text-sm text-dk-silver-dim">No images developed yet</p>
          <p className="font-mono text-xs text-dk-silver-dim/50 mt-2">
            Start extraction to populate the contact sheet
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] w-full relative film-grain bg-dk-bg">
      <FilmGrainOverlay opacity={0.03} />

      {/* Header strip */}
      <div className="h-10 liquid-glass border-b border-dk-silver-dim/10 flex items-center justify-between px-4 sm:px-6 relative z-20">
        <span className="negative-index">
          CONTACT SHEET
        </span>
        <span className="font-mono text-[10px] text-dk-silver-dim">
          {images.length} FRAMES
        </span>
      </div>

      {/* Virtualized grid */}
      <div className="h-[calc(100dvh-2.5rem)] pb-24 md:pb-0 px-2 sm:px-4 pt-4">
        <AutoSizer>
          {({ height, width }) => {
            const isMobile = width < 768;
            const targetCellSize = isMobile ? 150 : 200;
            const minCols = isMobile ? MIN_COLS_MOBILE : MIN_COLS_DESKTOP;
            
            const columnCount = Math.max(minCols, Math.floor(width / (targetCellSize + GAP)));
            const cellWidth = (width - (GAP * (columnCount - 1))) / columnCount;
            const cellHeight = cellWidth * 1.25; // 4:5 aspect ratio
            const rowCount = Math.ceil(images.length / columnCount);

            return (
              <FixedSizeGrid
                className="custom-scrollbar"
                columnCount={columnCount}
                columnWidth={cellWidth + GAP}
                height={height}
                rowCount={rowCount}
                rowHeight={cellHeight + GAP}
                width={width}
                overscanRowCount={3}
                itemData={{ images, columnCount, handleClick }}
              >
                {({ columnIndex, rowIndex, style, data }) => {
                  const idx = rowIndex * data.columnCount + columnIndex;
                  if (idx >= data.images.length) return null;

                  return (
                    <ContactSheetCell
                      image={data.images[idx]}
                      index={idx}
                      row={rowIndex}
                      onClick={data.handleClick}
                      style={{
                        ...style,
                        width: Number(style.width) - GAP,
                        height: Number(style.height) - GAP,
                        left: Number(style.left),
                        top: Number(style.top),
                      }}
                    />
                  );
                }}
              </FixedSizeGrid>
            );
          }}
        </AutoSizer>
      </div>
    </div>
  );
}
