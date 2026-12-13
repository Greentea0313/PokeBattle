import type { Metadata } from 'next';
import Link from 'next/link';
import versionData from '@/data/version.json';
import { coOccurrenceNote, dataBadge } from '@/lib/core/dataLabel';
import { ROLE_LABELS } from '@/lib/core/recommendation';
import { ROLES, type DataVersion } from '@/lib/core/types';

export const metadata: Metadata = { title: '소개·출처 | 포켓몬 배틀 도우미' };

const version = versionData as DataVersion;

/** SCR-05 (UC-10): what the service does, how to use it, unofficial notice, sources and data basis. */
export default function AboutPage() {
  return (
    <article className="space-y-6 leading-relaxed">
      <h1 className="text-2xl font-bold">소개·출처</h1>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">어떤 서비스인가요?</h2>
        <p>
          포켓몬 챔피언스 싱글 배틀(레귤레이션 {version.regulation})에서 쓰고 싶은 포켓몬 1~2마리를 고르면, 상위권 팀 데이터로 함께 쓰기 좋은 나머지 팀원과 역할, 팀의 타입 약점을 알려 드려요. AI는 계산한 후보 안에서만 팀원을 고르고 이유를 설명해요. AI가 응답하지 못하면 데이터 계산 결과를 바로 보여 드려요.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">사용 방법</h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>검색창에 포켓몬 이름이나 초성(예: ㅎㅋㄹ)을 입력하거나, 많이 쓰이는 포켓몬 목록에서 골라요.</li>
          <li>1~2마리를 고른 뒤 [추천 받기]를 눌러요.</li>
          <li>추천 팀 카드에서 역할과 이유를 보고, [추천 세트]로 게임에 입력할 특성·성격·지닌물건·기술을, [자세히 보기(근거)]로 근거 수치를 확인해요.</li>
          <li>아래 타입 약점표에서 팀이 조심할 타입을 확인해요.</li>
        </ol>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">역할 설명</h2>
        <ul className="space-y-1">
          {ROLES.map((role) => (
            <li key={role}>
              <span className="font-medium">{ROLE_LABELS[role].ko}</span>: {ROLE_LABELS[role].description}
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">데이터 출처와 기준 시점</h2>
        <p>{dataBadge(version)}</p>
        <p>{coOccurrenceNote(version)}</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            사용률·기술·지닌물건·특성·성격·능력 포인트:{' '}
            <a className="underline" href="https://championsbattledata.com/" target="_blank" rel="noreferrer">
              Pokemon Champions Battle Data
            </a>
          </li>
          <li>
            상위권 팀 구성(함께 쓰는 비율):{' '}
            <a className="underline" href="https://champs.pokedb.tokyo/" target="_blank" rel="noreferrer">
              배틀 데이터베이스 챔피언스
            </a>{' '}
            공개 데이터
          </li>
          <li>
            한국어 이름·도감 번호·이미지:{' '}
            <a className="underline" href="https://pokeapi.co/" target="_blank" rel="noreferrer">
              PokeAPI
            </a>
          </li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">알아 두세요</h2>
        <p>비공식 팬 프로젝트예요. 게임 회사와 관계가 없고, 공식 로고나 일러스트를 쓰지 않아요. 로그인 없이 쓰며 개인 정보를 모으지 않아요.</p>
      </section>
      <Link href="/" className="inline-block rounded-lg bg-primary px-4 py-2.5 font-medium text-primary-foreground">
        추천 받으러 가기
      </Link>
    </article>
  );
}
