import './StockDonutChart.css';

export type OverviewStatusFilter = 'all' | 'normal' | 'restock' | 'low' | 'out';

interface StockDonutChartProps {
  normalCount: number;
  lowCount: number;
  outCount: number;
  activeFilter: OverviewStatusFilter;
  onSelectFilter: (filter: OverviewStatusFilter) => void;
}

export default function StockDonutChart({
  normalCount,
  lowCount,
  outCount,
  activeFilter,
  onSelectFilter,
}: StockDonutChartProps) {
  const total = normalCount + lowCount + outCount;
  const normalPercent = total > 0 ? Math.round((normalCount / total) * 100) : 0;

  const size = 112;
  const strokeWidth = 13;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const segments: Array<{
    key: 'normal' | 'low' | 'out';
    count: number;
    color: string;
    label: string;
  }> = [
    { key: 'normal', count: normalCount, color: '#15803d', label: 'ปกติ' },
    { key: 'low', count: lowCount, color: '#eab308', label: 'ใกล้หมด' },
    { key: 'out', count: outCount, color: '#dc2626', label: 'หมด' },
  ];

  let accumulatedLength = 0;
  const arcData = segments.map((seg) => {
    const length = total > 0 ? (seg.count / total) * circumference : 0;
    const offset = accumulatedLength;
    accumulatedLength += length;
    return { ...seg, length, offset };
  });

  const toggleStatus = (key: 'normal' | 'low' | 'out') => {
    onSelectFilter(activeFilter === key ? 'all' : key);
  };

  return (
    <section className="donut-card" aria-labelledby="stock-status-heading" data-tour="overview-donut">
      <h2 id="stock-status-heading" className="donut-card__title">
        สถานะสต๊อก
      </h2>

      <div className="donut-card__body">
        {/* Interactive Donut Chart */}
        <div className="donut-visual">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="donut-svg"
            role="img"
            aria-label={`สต๊อกปกติ ${normalPercent} เปอร์เซ็นต์`}
          >
            {/* Background track */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              className="donut-track"
              strokeWidth={strokeWidth}
            />

            {total > 0 &&
              arcData.map((seg) => {
                if (seg.length <= 0) return null;
                const isDimmed =
                  activeFilter !== 'all' &&
                  activeFilter !== seg.key &&
                  !(
                    activeFilter === 'restock' &&
                    (seg.key === 'low' || seg.key === 'out')
                  );

                return (
                  <circle
                    key={seg.key}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${seg.length} ${circumference - seg.length}`}
                    strokeDashoffset={-seg.offset}
                    className={`donut-arc ${isDimmed ? 'donut-arc--dimmed' : ''}`}
                    onClick={() => toggleStatus(seg.key)}
                  >
                    <title>{`${seg.label}: ${seg.count} รายการ`}</title>
                  </circle>
                );
              })}
          </svg>

          <button
            type="button"
            className="donut-center-btn"
            onClick={() => toggleStatus('normal')}
            aria-label={`กรองสินค้าปกติ ${normalPercent}%`}
          >
            <span className="donut-center-btn__pct">{normalPercent}%</span>
            <span className="donut-center-btn__label">ปกติ</span>
          </button>
        </div>

        {/* Interactive Legend */}
        <div className="donut-legend" role="group" aria-label="กรองตามสถานะสต๊อก">
          {segments.map((seg) => {
            const isSelected =
              activeFilter === seg.key ||
              (activeFilter === 'restock' && (seg.key === 'low' || seg.key === 'out'));
            return (
              <button
                key={seg.key}
                type="button"
                className={`donut-legend__row ${
                  isSelected ? 'donut-legend__row--active' : ''
                }`}
                onClick={() => toggleStatus(seg.key)}
                aria-pressed={activeFilter === seg.key}
              >
                <span className="donut-legend__left">
                  <span
                    className="donut-legend__dot"
                    style={{ backgroundColor: seg.color }}
                    aria-hidden="true"
                  />
                  <span className="donut-legend__label">{seg.label}</span>
                </span>
                <span className="donut-legend__count">{seg.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="donut-card__hint">
        แตะตัวเลขในโดนัทหรือรายการด้านข้างเพื่อกรองรายการด้านล่าง
      </p>
    </section>
  );
}
