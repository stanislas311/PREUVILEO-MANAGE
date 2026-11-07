import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface PageTransitionProps {
  screenKey: string;
  children: React.ReactNode;
  className?: string;
}

const pageVariants = {
  initial: { opacity: 0, y: 10, filter: 'blur(2px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -6, filter: 'blur(2px)' },
};

const reducedVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

/** Entrée / sortie douce à chaque changement d’écran. */
export const PageTransition: React.FC<PageTransitionProps> = ({
  screenKey,
  children,
  className,
}) => {
  const reduce = useReducedMotion();

  return (
    <motion.div
      key={screenKey}
      className={className}
      variants={reduce ? reducedVariants : pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={
        reduce
          ? { duration: 0.12 }
          : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
      }
    >
      {children}
    </motion.div>
  );
};
