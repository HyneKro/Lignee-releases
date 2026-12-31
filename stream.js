'use strict';
// Backpressure limits memory use. Only validated blocks reach the browser's
// download manager. The final file is byte-for-byte the portable ZIP.
function installation(pack,tell){
  const abort=new AbortController();
  const options={credentials:'omit',referrerPolicy:'no-referrer'};
  let received=0;
  async function check(data,length,expected){
    if(data.length!==length)throw Error('Incomplete file');
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
    if(Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')!==expected)throw Error('Unexpected contents');
    return data;
  }
  async function* chunks(list){
    for(const [length,hash] of list){
      const res=await fetch('./plume/'+hash+'.bin',{...options,signal:abort.signal,redirect:'error'});
      if(!res.ok)throw Error('Application unavailable');
      yield await check(new Uint8Array(await res.arrayBuffer()),length,hash);
    }
  }
  async function* blocks(){
    yield* chunks(pack.parts);
    let offset=0, failures=0;
    while(offset<pack.modelBytes){
      let reader;
      try{
        const headers=offset?{Range:'bytes='+offset+'-'}:{};
        const res=await fetch(pack.model,{...options,signal:abort.signal,headers});
        if(res.status!==(offset?206:200))throw Error('Model unavailable');
        reader=res.body.getReader();
        let data=new Uint8Array(Math.min(pack.block,pack.modelBytes-offset)),used=0;
        while(offset<pack.modelBytes){
          const {value,done}=await reader.read();
          if(done)throw Error('Incomplete model');
          for(let pos=0;pos<value.length;){
            const n=Math.min(data.length-used,value.length-pos);
            if(!n)throw Error('Invalid size');
            data.set(value.subarray(pos,pos+n),used);
            used+=n;pos+=n;
            if(used===data.length){
              yield await check(data,used,pack.hashes[offset/pack.block]);
              offset+=used;used=0;failures=0;
              data=new Uint8Array(Math.min(pack.block,pack.modelBytes-offset));
            }
          }
        }
      }catch(error){
        if(abort.signal.aborted||++failures>2)throw error;
        await new Promise(resolve=>setTimeout(resolve,750*failures));
      }finally{if(reader)await reader.cancel().catch(()=>{});}
    }
    // A ZIP ends with its central directory, even when the last file is large.
    yield* chunks(pack.tail);
  }
  const iterator=blocks();
  let timer;
  return new ReadableStream({
    async pull(controller){
      try{
        timer=setTimeout(()=>abort.abort(),90000);
        const {value,done}=await iterator.next();
        if(abort.signal.aborted)throw Error('Cancelled');
        if(done){
          if(received!==pack.bytes)throw Error('Incomplete ZIP');
          controller.close();
          tell('done',received);
        }else{
          received+=value.length;
          controller.enqueue(value);
          tell(received===pack.bytes?'done':'progress',received);
        }
      }catch(error){
        if(!abort.signal.aborted||received<pack.bytes)tell('error');
        controller.error(error);
        abort.abort();
      }finally{clearTimeout(timer);}
    },
    cancel(){clearTimeout(timer);abort.abort();tell('cancel');return iterator.return();}
  });
}