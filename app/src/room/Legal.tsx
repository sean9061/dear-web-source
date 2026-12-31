// Terms, privacy policy, and the links to them. What the privacy policy says has to match worker/index.ts, worker/stats.ts,
// src/lib/track.ts and index.html (fonts): change them together, and move PRIVACY_CHANGED.
import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { SERVICE_NAME } from '@/lib/brand';
import { CONTACT_URL, OPERATOR, SOURCE_URL } from '@/lib/service';

const MADE = '2026年12月29日', PRIVACY_CHANGED = '2027年1月1日';
const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer" className="r-text inline-flex items-center">{children}</a>;

export function LegalLinks() {
  return (
    <nav aria-label="このサービスについて" className="flex flex-wrap gap-x-5 text-sub">
      <Link to="/terms" className="r-text inline-flex items-center">利用規約</Link>
      <Link to="/privacy" className="r-text inline-flex items-center">プライバシーポリシー</Link>
      {CONTACT_URL && <Out href={CONTACT_URL}>お問い合わせ</Out>}
      <Out href={SOURCE_URL}>ソースコード</Out>
    </nav>
  );
}

function Page({ title, changed, children }: { title: string; changed?: string; children: ReactNode }) {
  useEffect(() => { const before = document.title; document.title = `${title} | ${SERVICE_NAME}`; window.scrollTo(0, 0); return () => { document.title = before; }; }, [title]);
  return (
    <main className="mx-auto min-h-full max-w-md px-5 pb-14 pt-6">
      <Link to="/" className="r-text inline-flex items-center">トップへ</Link>
      <h1 className="r-h mt-4">{title}</h1>
      <p className="mt-1 text-sm text-sub">{MADE} 制定{changed && `、${changed} 改定`}</p>
      {children}
      <footer className="mt-12"><LegalLinks /></footer>
    </main>
  );
}
const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-8"><h2 className="text-lg font-extrabold">{title}</h2><div className="mt-2 flex flex-col gap-3">{children}</div></section>
);
const List = ({ items }: { items: string[] }) => <ul className="flex list-disc flex-col gap-1.5 pl-5">{items.map((t) => <li key={t}>{t}</li>)}</ul>;
const Contact = () => CONTACT_URL ? <p><Out href={CONTACT_URL}>お問い合わせフォーム</Out></p> : null;

export function Terms() {
  return (
    <Page title="利用規約">
      <p className="mt-6">{SERVICE_NAME}は、お祝いのメッセージをリンクで送り、ARで見てもらうサービスです。{OPERATOR}（以下「運営者」）が個人で運営しています。お祝いをつくる人と受け取る人は、この規約に同意したうえで使ってください。</p>
      <Part title="リンクの扱い">
        <p>リンクを知っている人は、だれでもお祝いを開けます。送る相手と、書く内容に気をつけてください。</p>
        <p>お祝いは、つくってから30日間開けます。期限のあとは元に戻せません。残しておきたいときは、期限までに写真を撮って保存してください。</p>
        <p>送った人は、つくった端末のトップページからお祝いを削除できます。ブラウザのデータを消すと、その端末からは削除できなくなります。</p>
      </Part>
      <Part title="してはいけないこと">
        <List items={[
          '性的、暴力的、差別的な内容を送ること',
          'いやがらせ、中傷、脅しに使うこと',
          '写っている人の許可がない写真や、他人が権利を持つ写真・文章を使うこと',
          '他人の住所や電話番号などを、本人の許可なく書くこと',
          '他人になりすますこと',
          '宣伝や勧誘のために、多くの人へ送ること',
          '法律に反すること、サービスの動きを妨げること',
        ]} />
      </Part>
      <Part title="お祝いを止めるとき">
        <p>この規約に反する内容や、通報を受けて問題があると判断した内容は、予告なく開けなくすることがあります。</p>
      </Part>
      <Part title="書いた文章と写真の権利">
        <p>文章と写真の権利は、もとの持ち主に残ります。運営者は、お祝いを保存して相手に見せるためと、通報の内容を確かめるためにだけ使います。</p>
      </Part>
      <Part title="ARで見るとき">
        <p>まわりの人や物に気をつけ、安全な場所で使ってください。歩きながらや、運転中には使わないでください。端末やブラウザによっては、ARで見られないことがあります。</p>
      </Part>
      <Part title="サービスの変更と責任">
        <p>サービスの内容を変えたり、止めたり、終えたりすることがあります。お祝いが必ず届くこと、いつでも開けることは保証できません。</p>
        <p>サービスを使って生じた損害について、運営者は、故意または重大な過失がある場合を除いて責任を負いません。ただし、法律で責任を免れないと決まっている場合は、その法律に従います。</p>
      </Part>
      <Part title="規約の変更">
        <p>規約を変えるときは、このページに新しい内容と日付を載せます。大きな変更は、始める前にトップページでも知らせます。この規約には日本の法律が適用されます。</p>
      </Part>
      <Part title="ソフトウェア">
        <p>画面のプログラムには、GPL-3.0で公開されているAlvaARを改造したものが入っています。画面のプログラムのソースコードも、同じGPL-3.0で公開しています。</p>
        <p><Out href={SOURCE_URL}>ソースコードを見る</Out></p>
        <p>絵文字の形は、<Out href="https://github.com/jdecked/twemoji">Twemoji</Out>（Twitterほか、<Out href="https://creativecommons.org/licenses/by/4.0/deed.ja">CC BY 4.0</Out>）の絵を立体に変えたものです。メッセージの改行には、<Out href="https://github.com/google/budoux">BudouX</Out>（Google、Apache-2.0）を使っています。</p>
      </Part>
      {CONTACT_URL && <Part title="問い合わせ先"><Contact /></Part>}
    </Page>
  );
}

export function Privacy() {
  return (
    <Page title="プライバシーポリシー" changed={PRIVACY_CHANGED}>
      <p className="mt-6">{SERVICE_NAME}を運営する{OPERATOR}（以下「運営者」）が、どんな情報を、何のために扱うかを説明します。会員登録はありません。お祝いを送るときも受け取るときも、メールアドレスや電話番号は聞きません。</p>
      <Part title="お祝いの内容">
        <p>送る人が入れた名前、見出し、メッセージ、写真（3枚まで）と、選んだデザインをサーバーに保存します。お祝いを相手に見せるためと、通報の内容を確かめるために使います。</p>
        <p>写真は、送る人の端末で小さくしてから送られます。不適切な写真かどうかの自動の確認も端末の中で行い、その結果だけを写真と一緒に保存します。</p>
        <p>リンクを知っている人は、だれでも内容を見られます。</p>
      </Part>
      <Part title="カメラとセンサー">
        <p>ARのためのカメラの映像と動きのセンサーの値は、端末の中だけで使います。サーバーには送りません。お祝いを見ながら撮った写真も、サーバーには保存しません。</p>
      </Part>
      <Part title="使われ方の記録">
        <p>サービスを直すために、次のことを記録します。</p>
        <List items={[
          '開いたページと、どのサイトやアプリから来たか（サイトの名前だけで、ページのアドレスは残しません）',
          'お祝いをつくる途中でどこまで進んだか、お祝いを開いた、ARで置いた、写真を撮ったなどの操作と、その時刻',
          'どのお祝いでの操作か',
          '画面が出るまでの時間、ARの動き具合、エラーの内容',
          '端末の種類（iPhone、Androidなど）と、ブラウザの種類。機種の名前は残しません',
          'ブラウザごとにつくる、でたらめな文字列の番号',
        ]} />
        <p>番号は、同じブラウザからの操作をまとめて数えるためのものです。名前とメッセージの文章は、この記録に入れません。記録を日ごとに合計した数は、Googleドライブの表にまとめます。表に1人ずつの記録や番号は入れません。</p>
      </Part>
      <Part title="通報と問い合わせ">
        <p>通報では、選んだ理由と書かれた内容を保存し、確認のために使います。問い合わせで受け取った内容と、返事がいるときに書いてもらうメールアドレスは、返事と対応のために使います。</p>
      </Part>
      <Part title="端末に保存するもの">
        <p>この端末から送ったお祝いの一覧、削除するための鍵、上に書いた番号を、ブラウザの中に保存します。ブラウザのデータを消すと、なくなります。広告のためのCookieは使いません。</p>
      </Part>
      <Part title="消す時期">
        <p>お祝いは30日で開けなくなり、その後1日ほどのうちに、名前、見出し、メッセージ、写真をサーバーから消します。送った人が削除したときは、その場で消します。</p>
        <p>通報を受けて止めたお祝いは、写真をその場で消し、名前と文章は確認のために期限まで残します。</p>
        <p>データベースの復元用の控えには、消したあとも最大30日残ることがあります。</p>
        <p>使われ方の記録と通報の内容は、90日たつと、その後1日ほどのうちに消します。日ごとに合計した数は、期限を決めずに残します。</p>
        <p>デザインの種類やつくった日時など、名前、文章、写真を除いたお祝いの記録は、期限を決めずに残します。</p>
      </Part>
      <Part title="ほかの会社のサービス">
        <p>次のサービスを使っています。海外のサーバーで扱われることがあります。</p>
        <List items={[
          'Cloudflare: 画面の配信とデータの保存。IPアドレスなどの接続の記録も扱われます',
          'Google Fonts: 画面の文字の表示。ページを開くと、IPアドレスなどがGoogleに伝わります',
          'Googleフォーム: 問い合わせの受け付け',
          'Googleドライブ: 使われ方を日ごとに合計した数の保存',
          'LINE: 「LINEで送る」を押したときに、リンクと、相手とあなたの名前を入れた短い文をLINEに渡します',
        ]} />
        <p>このほかには、法律で求められた場合を除き、本人の同意なく情報をほかの人や会社に渡しません。</p>
      </Part>
      <Part title="確認や削除の依頼">
        <p>自分の名前や写真が使われているお祝いを消したいとき、保存されている情報を確かめたいときや直したいときは、問い合わせてください。お祝いのリンクがあると、早く確かめられます。</p>
        <Contact />
      </Part>
      <Part title="このページの変更">
        <p>扱う情報や使い方を変えるときは、このページを直して日付を載せます。</p>
      </Part>
    </Page>
  );
}
