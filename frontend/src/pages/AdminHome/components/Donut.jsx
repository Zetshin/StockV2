import { STATUS } from "../stockUtils.js";

const SEGMENTS = ["normal", "low", "out"];

export default function Donut({ counts, percent, activeFilter = "all", onSelect = () => {} }) {
  const safeCounts = SEGMENTS.reduce((result, key) => {
    result[key] = Math.max(0, Number(counts?.[key]) || 0);
    return result;
  }, {});
  const total = SEGMENTS.reduce((sum, key) => sum + safeCounts[key], 0);
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const centerLabel = activeFilter === "all"
    ? STATUS.normal.label
    : STATUS[activeFilter]?.label ?? STATUS.normal.label;
  let offset = 0;

  return (
    <div
      className="donut"
      role="img"
      aria-label={`สถานะสินค้า ${percent}% ${centerLabel}`}
    >
      <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          stroke="#eef2f9"
          strokeWidth="12"
        />
        <g transform="rotate(-120 42 42)">
          {SEGMENTS.map((key) => {
            const length = total ? (safeCounts[key] / total) * circumference : 0;
            const isActive = activeFilter === "all" || activeFilter === key;
            const segment = (
              <circle
                key={key}
                cx="42"
                cy="42"
                r={radius}
                fill="none"
                stroke={STATUS[key].color}
                strokeWidth="12"
                strokeDasharray={`${length} ${circumference - length}`}
                strokeDashoffset={-offset}
                opacity={isActive ? 1 : 0.25}
                tabIndex={length > 0 ? 0 : -1}
                role="button"
                aria-label={`${STATUS[key].label} ${safeCounts[key]} รายการ`}
                style={{ cursor: length > 0 ? "pointer" : "default" }}
                onClick={() => length > 0 && onSelect(key)}
                onKeyDown={(event) => {
                  if (length > 0 && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault();
                    onSelect(key);
                  }
                }}
              />
            );
            offset += length;
            return segment;
          })}
        </g>
      </svg>
      <div className="donut-label">
        <strong>{percent}%</strong>
        <span>{centerLabel}</span>
      </div>
    </div>
  );
}
