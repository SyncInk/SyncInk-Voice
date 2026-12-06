export const SkeletonLine = ({
  width = '100%',
  height = '14px',
}: {
  width?: string;
  height?: string;
}) => <div className="skeleton" style={{ width, height, marginBottom: 10 }} />;

export const SkeletonCard = () => (
  <div className="card liquid-glass liquid-glass-surface">
    <SkeletonLine width="38%" height="18px" />
    <SkeletonLine width="68%" height="12px" />
    <SkeletonLine width="92%" height="12px" />
  </div>
);

export const SkeletonSection = () => (
  <div className="card liquid-glass liquid-glass-surface">
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
      <div style={{ flex: 1 }}>
        <SkeletonLine width="160px" height="16px" />
        <SkeletonLine width="260px" height="12px" />
      </div>
      <div className="skeleton" style={{ width: 108, height: 36, borderRadius: 9999 }} />
    </div>
  </div>
);
