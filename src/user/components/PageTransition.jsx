import { motion } from 'framer-motion'

export default function PageTransition({ children }) {
  return (
    <motion.main
      initial={{ x: 28, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -18, opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="pb-20"
    >
      {children}
    </motion.main>
  )
}
