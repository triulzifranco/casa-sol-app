export default defineEventHandler(async event=>({user:await session(event)}))
