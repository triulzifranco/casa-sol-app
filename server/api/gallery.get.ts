export default defineEventHandler(async event=>(await readGallery(event)).photos)
