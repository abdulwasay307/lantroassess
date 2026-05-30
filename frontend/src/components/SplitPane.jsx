import React, { useState, useRef, useEffect } from 'react';
import './SplitPane.css';

export default function SplitPane({
  direction = 'horizontal', // 'horizontal' (left-right) or 'vertical' (top-bottom)
  minSize = 20, // percentage or px
  maxSize = 80,
  initialSize = 50,
  left,
  right,
  top,
  bottom
}) {
  const [size, setSize] = useState(initialSize);
  const containerRef = useRef(null);
  const isResizing = useRef(false);

  const handleMouseDown = (e) => {
    e.preventDefault();
    isResizing.current = true;
    document.body.style.cursor = direction === 'horizontal' ? 'col-resize' : 'row-resize';
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizing.current || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      let newSize;

      if (direction === 'horizontal') {
        const offset = e.clientX - rect.left;
        newSize = (offset / rect.width) * 100;
      } else {
        const offset = e.clientY - rect.top;
        newSize = (offset / rect.height) * 100;
      }

      if (newSize >= minSize && newSize <= maxSize) {
        setSize(newSize);
      }
    };

    const handleMouseUp = () => {
      if (isResizing.current) {
        isResizing.current = false;
        document.body.style.cursor = 'default';
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [direction, minSize, maxSize]);

  if (direction === 'horizontal') {
    return (
      <div className="split-pane horizontal" ref={containerRef}>
        <div className="pane left-pane" style={{ width: `${size}%` }}>
          {left}
        </div>
        <div className="resizer vertical-resizer" onMouseDown={handleMouseDown}>
          <div className="resizer-handle"></div>
        </div>
        <div className="pane right-pane" style={{ width: `${100 - size}%` }}>
          {right}
        </div>
      </div>
    );
  }

  return (
    <div className="split-pane vertical" ref={containerRef}>
      <div className="pane top-pane" style={{ height: `${size}%` }}>
        {top}
      </div>
      <div className="resizer horizontal-resizer" onMouseDown={handleMouseDown}>
        <div className="resizer-handle"></div>
      </div>
      <div className="pane bottom-pane" style={{ height: `${100 - size}%` }}>
        {bottom}
      </div>
    </div>
  );
}
