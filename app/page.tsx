import { PlanFinder } from './PlanFinder.tsx';

export default function Home() {
  return (
    <main>
      <header className="masthead">
        <strong>Acme Webhooks</strong>
        <span>A fictional company. This page is a demo of{' '}
          <a href="https://github.com/tensorpass/aiconnect">AI Connect</a>.</span>
      </header>
      <PlanFinder />
    </main>
  );
}
