// FR-10-02, FR-10-03: source attribution and unofficial fan-project notice on every screen.
// The data-basis line is generated from DataVersion once R2 adds data/version.json (FR-10-04).
export default function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-surface px-4 py-6 text-xs leading-relaxed text-content-muted">
      <p className="font-medium text-content">비공식 팬 프로젝트예요. 게임 회사와 관계가 없어요.</p>
      <p className="mt-1">
        데이터 출처:{' '}
        <a className="underline" href="https://championsbattledata.com/" target="_blank" rel="noreferrer">
          Pokemon Champions Battle Data
        </a>
        {' · '}
        <a className="underline" href="https://champs.pokedb.tokyo/" target="_blank" rel="noreferrer">
          배틀 데이터베이스 챔피언스
        </a>
        {' · '}
        <a className="underline" href="https://pokeapi.co/" target="_blank" rel="noreferrer">
          PokeAPI
        </a>
      </p>
    </footer>
  );
}
