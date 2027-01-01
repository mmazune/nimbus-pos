import { Head, Html, Main, NextScript } from "next/document";

// S0 part 2: the size of letters is set on <html> before the first paint, so a page never jumps from
// one size to another. The same key as lib/text-size.ts. No other script runs here.
const TEXT_SIZE =
  "try{var t=localStorage.getItem('nimbus.textSize');if(t==='m'||t==='l')document.documentElement.setAttribute('data-text',t)}catch(e){}";

export default function Document() {
  return (
    <Html lang="en-GB">
      <Head>
        <script dangerouslySetInnerHTML={{ __html: TEXT_SIZE }} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
