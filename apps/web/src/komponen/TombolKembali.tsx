export const TombolKembali = ({ onClick }: { onClick: () => void }) => (
  <button type="button" aria-label="Kembali" onClick={onClick} className="-ml-[12px] flex size-[48px] items-center justify-center">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M15 5l-7 7 7 7" />
    </svg>
  </button>
);
