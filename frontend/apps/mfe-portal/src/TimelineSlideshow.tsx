import { useId, useState, type KeyboardEvent } from 'react';
import ReactMarkdown from 'react-markdown';
import type { TimelineSlide } from './lessonTimeline';

export default function TimelineSlideshow({ slides }: { slides: TimelineSlide[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const slideId = useId();
  const index = Math.min(activeIndex, Math.max(0, slides.length - 1));
  const slide = slides[index];

  if (!slide) return <p role="status">Chưa có mốc diễn biến để trình chiếu cho bài học này.</p>;

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    setActiveIndex(event.key === 'Home' ? 0 : event.key === 'End' ? slides.length - 1
      : Math.max(0, Math.min(slides.length - 1, index + (event.key === 'ArrowRight' ? 1 : -1))));
  };

  return (
    <section className="lesson-slideshow" role="region" aria-roledescription="trình chiếu"
      aria-label="Slide tóm tắt sự kiện" tabIndex={0} onKeyDown={handleKeyDown}>
      <div className="lesson-slideshow__slide" id={slideId} aria-live="polite" aria-atomic="true">
        <article role="group" aria-roledescription="slide" aria-label={`${index + 1} / ${slides.length}`}>
          <small>MỐC DIỄN BIẾN · {index + 1} / {slides.length}</small>
          <h4>{slide.title}</h4>
          <div className="lesson-prose"><ReactMarkdown>{slide.content}</ReactMarkdown></div>
        </article>
      </div>
      <div className="lesson-slideshow__controls">
        <button type="button" className="lesson-button" disabled={index === 0}
          aria-controls={slideId} onClick={() => setActiveIndex(index - 1)}>← Trước</button>
        <div className="lesson-slideshow__steps" aria-label="Chọn mốc diễn biến">
          {slides.map((item, step) => (
            <button key={step} type="button" aria-label={`Mốc ${step + 1}: ${item.title}`}
              aria-current={step === index ? 'step' : undefined} aria-controls={slideId}
              onClick={() => setActiveIndex(step)}>{step + 1}</button>
          ))}
        </div>
        <button type="button" className="lesson-button lesson-button--primary" disabled={index === slides.length - 1}
          aria-controls={slideId} onClick={() => setActiveIndex(index + 1)}>Tiếp →</button>
      </div>
    </section>
  );
}
