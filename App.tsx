import React from 'react';
import FlappyGame from './components/FlappyGame';

function App() {
  return (
    <div className="w-screen h-screen bg-gray-900 flex justify-center items-center">
      <div className="w-full h-full relative max-w-[800px] max-h-[1000px] bg-[#0B1026] overflow-hidden shadow-2xl md:rounded-xl border border-gray-700">
        <FlappyGame />
      </div>
    </div>
  );
}

export default App;