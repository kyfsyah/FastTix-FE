"use client";

import React, { useState, useEffect, useCallback } from "react";
import Image from "next/image";

interface HeroBanner {
  id: number;
  src: string;
  alt: string;
}

const HERO_BANNERS: HeroBanner[] = [
  {
    id: 1,
    src: "/image/Banner/fasttix-akhir-tahun.png",
    alt: "FastTix - Tutup tahun di barisan depan. Temukan konser dan festival akhir tahun.",
  },
  {
    id: 2,
    src: "/image/Banner/fasttix-tiket.png",
    alt: "FastTix - Tiket ngebut, antre lewat. Beli dari HP, langsung dapat e-ticket.",
  },
  {
    id: 3,
    src: "/image/Banner/fasttix-jual.png",
    alt: "FastTix - Punya acara? Jual di sini. Buat event dan pantau penjualan di satu tempat.",
  },
];

export default function HeroSlider() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const totalSlides = HERO_BANNERS.length;

  const nextSlide = useCallback(() => {
    setActiveSlide((prev) => (prev + 1) % totalSlides);
  }, [totalSlides]);

  const prevSlide = useCallback(() => {
    setActiveSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
  }, [totalSlides]);

  // Auto-play slider every 4.5 seconds unless hovered
  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      nextSlide();
    }, 4500);
    return () => clearInterval(timer);
  }, [isPaused, nextSlide]);

  // Circular offset for 3 stacked slides (-1, 0, +1)
  const getRelativeOffset = (index: number) => {
    let diff = index - activeSlide;
    if (diff > totalSlides / 2) diff -= totalSlides;
    if (diff < -totalSlides / 2) diff += totalSlides;
    return diff;
  };

  return (
    <section
      className="w-full max-w-[1600px] mx-auto px-3 sm:px-6 pt-6 sm:pt-8 pb-3 overflow-hidden"
      style={{ contain: "layout paint" }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Aspect-locked stage matching the 1600x480 (10:3) banners so text & artwork never crop */}
      <div className="relative w-[88%] sm:w-[82%] lg:w-[80%] max-w-[1280px] mx-auto aspect-[10/3] flex items-center justify-center">
        {HERO_BANNERS.map((slide, index) => {
          const offset = getRelativeOffset(index);

          let translateX = "0%";
          let scale = 1;
          let zIndex = 30;
          let opacity = 1;

          if (offset === -1) {
            translateX = "-10.5%";
            scale = 0.91;
            zIndex = 20;
            opacity = 0.72;
          } else if (offset === 1) {
            translateX = "10.5%";
            scale = 0.91;
            zIndex = 20;
            opacity = 0.72;
          }

          return (
            <div
              key={slide.id}
              onClick={() => {
                if (offset === -1) prevSlide();
                if (offset === 1) nextSlide();
              }}
              style={{
                transform: `translate3d(${translateX}, 0, 0) scale(${scale})`,
                zIndex,
                opacity,
              }}
              className={`absolute inset-0 rounded-2xl sm:rounded-3xl md:rounded-[28px] transition-[transform,opacity] duration-500 ease-out will-change-transform overflow-hidden border ${
                offset === 0
                  ? "border-slate-200/80 shadow-[0_14px_38px_rgba(15,23,42,0.16)] cursor-default"
                  : "border-slate-200/60 shadow-md cursor-pointer"
              }`}
            >
              <Image
                src={slide.src}
                alt={slide.alt}
                fill
                priority={index === 0}
                sizes="(max-width: 640px) 88vw, (max-width: 1024px) 82vw, 1280px"
                className="object-cover select-none"
                draggable={false}
              />
            </div>
          );
        })}

        {/* Left Navigation Arrow */}
        <button
          type="button"
          onClick={prevSlide}
          className="absolute -left-3 sm:-left-5 lg:-left-6 top-1/2 -translate-y-1/2 z-40 w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-white hover:bg-slate-50 text-slate-700 shadow-[0_4px_16px_rgba(0,0,0,0.16)] border border-slate-100 flex items-center justify-center transition cursor-pointer hover:scale-105 active:scale-95"
          aria-label="Previous slide"
        >
          <svg
            className="w-4 h-4 sm:w-5 sm:h-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2.5"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>

        {/* Right Navigation Arrow */}
        <button
          type="button"
          onClick={nextSlide}
          className="absolute -right-3 sm:-right-5 lg:-right-6 top-1/2 -translate-y-1/2 z-40 w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-white hover:bg-slate-50 text-slate-700 shadow-[0_4px_16px_rgba(0,0,0,0.16)] border border-slate-100 flex items-center justify-center transition cursor-pointer hover:scale-105 active:scale-95"
          aria-label="Next slide"
        >
          <svg
            className="w-4 h-4 sm:w-5 sm:h-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2.5"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 5l7 7-7 7"
            />
          </svg>
        </button>
      </div>

      {/* Pagination Dots */}
      <div className="flex items-center justify-center gap-2 mt-4 sm:mt-5 mb-5 sm:mb-7">
        {HERO_BANNERS.map((slide, idx) => (
          <button
            key={slide.id}
            type="button"
            onClick={() => setActiveSlide(idx)}
            className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
              activeSlide === idx
                ? "w-7 bg-[#1D54E8]"
                : "w-2 bg-[#BFDBFE] hover:bg-blue-300"
            }`}
            aria-label={`Select slide ${idx + 1}`}
          />
        ))}
      </div>
    </section>
  );
}
