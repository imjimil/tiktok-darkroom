import { useUIStore } from '../../stores/useUIStore';
import { motion, Variants } from 'framer-motion';
import { ArrowRight, ShieldCheck, DownloadSimple, Faders, ImagesSquare } from '@phosphor-icons/react';

export function LandingPage() {
  const { setViewMode } = useUIStore();

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15,
        delayChildren: 0.2,
      },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 30 },
    show: { 
      opacity: 1, 
      y: 0,
      transition: { type: "spring", stiffness: 100, damping: 20 }
    },
  };

  return (
    <div className="min-h-[100dvh] w-full bg-dk-bg overflow-x-hidden relative flex flex-col justify-between">
      {/* Soft Ethereal Background Graphic */}
      <div className="absolute top-0 right-0 w-3/4 h-[80vh] bg-gradient-radial from-dk-accent/20 to-transparent opacity-60 pointer-events-none blur-3xl rounded-full translate-x-1/4 -translate-y-1/4" />

      {/* Header */}
      <header className="w-full p-8 md:p-12 flex justify-between items-center relative z-10">
        <button
          onClick={() => setViewMode('landing')}
          aria-label="Return to home"
          className="group focus:outline-none"
        >
          <h1 className="font-display italic text-2xl md:text-3xl text-dk-silver transition-opacity duration-500 group-hover:opacity-60 group-active:translate-y-[1px]">
            Darkroom
          </h1>
        </button>
        <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-black/5">
          <ShieldCheck weight="fill" className="text-dk-silver-dim w-4 h-4" />
          <span className="font-mono text-[9px] uppercase tracking-widest text-dk-silver-dim">Local First</span>
        </div>
      </header>

      {/* Main Hero Content */}
      <main className="flex-1 flex flex-col lg:flex-row items-center px-8 md:px-16 lg:px-24 py-12 gap-16 relative z-10 max-w-7xl mx-auto w-full">
        
        {/* Left Column - Typography & CTAs */}
        <motion.div 
          className="flex-1 flex flex-col items-start"
          variants={containerVariants}
          initial="hidden"
          animate="show"
        >
          <motion.div variants={itemVariants} className="mb-4">
            <span className="font-mono text-[10px] text-dk-silver-dim uppercase tracking-[0.2em] bg-white px-4 py-2 rounded-full shadow-sm border border-black/5">
              Extraction Core v2.0
            </span>
          </motion.div>
          
          <motion.h2 variants={itemVariants} className="font-display italic text-6xl md:text-8xl lg:text-9xl text-dk-silver leading-[0.9] tracking-tight mb-8">
            Your TikTok archive,<br/>developed locally.
          </motion.h2>
          
          <motion.p variants={itemVariants} className="font-body text-lg md:text-xl text-dk-silver-dim max-w-xl leading-relaxed mb-12">
            Recover and preserve your saved TikTok image galleries. Darkroom processes your JSON data export entirely in your browser—no uploads, no cloud storage.
          </motion.p>
          
          <motion.div variants={itemVariants} className="flex gap-4">
            <button
              onClick={() => setViewMode('ingest')}
              className="h-16 px-10 bg-dk-silver text-white rounded-full font-body text-base hover:bg-black transition-all duration-500 shadow-diffused flex items-center gap-4 group"
            >
              Enter Darkroom
              <ArrowRight weight="bold" className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
          </motion.div>
        </motion.div>

        {/* Right Column - Editorial Bento Guide */}
        <motion.div 
          className="w-full lg:w-5/12 flex flex-col gap-6"
          variants={containerVariants}
          initial="hidden"
          animate="show"
        >
          <motion.div variants={itemVariants} className="bg-white p-8 rounded-[2rem] shadow-diffused border border-black/5 relative overflow-hidden group">
            <div className="w-12 h-12 bg-dk-bg rounded-full flex items-center justify-center mb-6 border border-black/5">
              <DownloadSimple weight="light" className="w-5 h-5 text-dk-silver" />
            </div>
            <h3 className="font-display italic text-2xl text-dk-silver mb-2">1. Export Data</h3>
            <p className="font-body text-sm text-dk-silver-dim leading-relaxed">
              Request your data export from the TikTok app in JSON format. Download the zip file and extract it.
            </p>
          </motion.div>

          <motion.div variants={itemVariants} className="bg-white p-8 rounded-[2rem] shadow-diffused border border-black/5 relative overflow-hidden">
            <div className="w-12 h-12 bg-dk-bg rounded-full flex items-center justify-center mb-6 border border-black/5">
              <Faders weight="light" className="w-5 h-5 text-dk-silver" />
            </div>
            <h3 className="font-display italic text-2xl text-dk-silver mb-2">2. Initialize Core</h3>
            <p className="font-body text-sm text-dk-silver-dim leading-relaxed">
              Drop the `user_data_tiktok.json` file into the Darkroom canvas. We instantly parse thousands of links without hitting any servers.
            </p>
          </motion.div>

          <motion.div variants={itemVariants} className="bg-white p-8 rounded-[2rem] shadow-diffused border border-black/5 relative overflow-hidden">
            <div className="w-12 h-12 bg-dk-bg rounded-full flex items-center justify-center mb-6 border border-black/5">
              <ImagesSquare weight="light" className="w-5 h-5 text-dk-silver" />
            </div>
            <h3 className="font-display italic text-2xl text-dk-silver mb-2">3. Develop Archive</h3>
            <p className="font-body text-sm text-dk-silver-dim leading-relaxed">
              Darkroom automatically identifies your saved slideshows and extracts high-resolution images into a beautiful, curated gallery.
            </p>
          </motion.div>
        </motion.div>

      </main>

      {/* Footer */}
      <footer className="w-full p-8 md:p-12 flex justify-between items-center relative z-10 border-t border-black/5 mt-12">
        <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">Open Source Interface</span>
        <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">Crafted meticulously</span>
      </footer>
    </div>
  );
}
