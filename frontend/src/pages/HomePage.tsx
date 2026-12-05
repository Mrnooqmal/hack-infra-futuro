import { TEXTS } from '../constants/texts';

export const HomePage = () => (
  <main className="page">
    <h1>{TEXTS.home.title}</h1>
    <p>{TEXTS.home.description}</p>
  </main>
);
