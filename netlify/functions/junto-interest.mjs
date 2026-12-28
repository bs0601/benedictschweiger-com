import {getStore} from '@netlify/blobs';
import {handle} from '../lib/junto.mjs';
export default async (request, context) => {
  if(new URL(request.url).hostname!=='benedictschweiger.com')return new Response(null,{status:403});
  return handle(request,context,getStore({name:'junto-interest-v1',consistency:'strong'}));
};
export const config={rateLimit:{windowSize:60,windowLimit:10,aggregateBy:['ip']}};
