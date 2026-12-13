/** Ordered inline files only. Filenames and filesystem locations stay out of the record. */
export type Media = {
  type: 'image' | 'sequence' | 'video'
  items: string[]
}
