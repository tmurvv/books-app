import React from 'react';
import './App.css';

export const App: React.FC = () => {
  return (
    <div className="app">
      <header>
        <h1>Books App</h1>
        <nav>
          <a href="/">Home</a>
          <a href="/books">Books</a>
          <a href="/authors">Authors</a>
        </nav>
      </header>
      <main>
        <section>
          <h2>Welcome</h2>
          <p>Personal literary library application</p>
        </section>
      </main>
    </div>
  );
};
