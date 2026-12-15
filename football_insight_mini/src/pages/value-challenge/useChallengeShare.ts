import { computed, getCurrentInstance, nextTick, onScopeDispose, ref } from 'vue'
import { getChallengeCode, publishChallenge } from '../../api/valueChallenge'
import type { Submission } from '../../types/valueChallenge'
import { exportCanvasToTempFile, flushCanvas, materializePosterCode, savePosterWithPermission } from '../../utils/canvasPoster'
import { avatarThumbUrl } from '../../utils/avatarThumb'
import { extractApiErrorMessage } from '../../utils/apiError'
import { validCode } from './helpers'
import { card, drawChallenge, poster, presets, type Result } from './poster'

function image(src:string):Promise<string> {
  return new Promise(resolve=>{
    if(!src) return resolve('')
    const timer=setTimeout(()=>resolve(''),3500)
    uni.getImageInfo({src,success:r=>{clearTimeout(timer);resolve(r.path)}, fail:()=>{clearTimeout(timer);resolve('')}})
  })
}

function environment() {
  // #ifdef MP-WEIXIN
  const target=uni.getAccountInfoSync().miniProgram.envVersion
  if(target==='trial'||target==='develop') return target
  // #endif
  return 'release' as const
}

export function useChallengeShare(){
  const instance=getCurrentInstance()
  const visible=ref(false),busy=ref(false),message=ref(''),code=ref(''),style=ref(0)
  const cards=ref<string[]>([]),posters=ref<string[]>([])
  const current=computed(()=>posters.value[style.value]||'')
  const cover=computed(()=>cards.value[style.value]||'')
  let revision=0, faces:string[]|undefined, game:Result|undefined, input:Submission|undefined
  let queue=Promise.resolve()
  let miniCode:Awaited<ReturnType<typeof getChallengeCode>>|undefined

  function clear(){
    revision++
    visible.value=false; busy.value=false; message.value='';code.value=''
    cards.value=[];posters.value=[];faces=undefined;miniCode=undefined;game=undefined;input=undefined
  }
  onScopeDispose(clear)

  async function render(result:Result,theme:number,photos:string[],kind:'poster'|'card',path=''){
    const spec=kind==='poster'?poster:card
    await nextTick()
    const ctx=uni.createCanvasContext(spec.canvasId,instance)
    drawChallenge(ctx,result,theme,photos,kind,path)
    await flushCanvas(ctx)
    return exportCanvasToTempFile({...spec,fileType:'png',instance})
  }

  function generate() {
    const result=game, body=input, key=revision
    if(!result||!body||busy.value||current.value)return
    busy.value=true;message.value=''
    // Serialize draws and discard every stale response, including after a new round.
    queue=queue.then(async()=>{
      const active=()=>key===revision
      if(!active())return
      try {
        if(!code.value){
          const data=await publishChallenge(body)
          if(!active())return
          if(!validCode(data.code))throw Error('挑战链接生成失败')
          code.value=data.code
        }
        if(!faces){
          const loaded=await Promise.all(result.pairs[0].map(p=>image(avatarThumbUrl(p.avatar_url,240))))
          if(!active())return
          faces=loaded
        }
        while(active()&&!current.value){
          const theme=style.value
          if(!cards.value[theme]){
            const url=await render(result,theme,faces,'card').catch(()=>'')
            if(!active())return
            cards.value[theme]=url
          }
          if(!miniCode){
            const value=await getChallengeCode(code.value,environment())
            if(!active())return
            miniCode=value
          }
          const local=await materializePosterCode(miniCode)
          try {
            if(!active())return
            // #ifdef MP-WEIXIN
            if(!await image(local.path))throw Error('小程序码加载失败')
            // #endif
            if(!active())return
            const url=await render(result,theme,faces,'poster',local.path)
            if(!active())return
            posters.value[theme]=url
          } finally {local.cleanup()}
        }
      } catch(error){
        if(active()){
          miniCode=undefined
          message.value=code.value?'海报生成失败，仍可发送微信卡片。':extractApiErrorMessage(error,'分享准备失败，请重试')
        }
      } finally {if(active())busy.value=false}
    })
  }
  function open(result:Result,body:Submission){
    game=result;input=body;visible.value=true;generate()
  }
  function select(i:number){
    if(!presets[i])return
    style.value=i;message.value=''
    generate()
  }
  function preview(){if(current.value)uni.previewImage({urls:[current.value]})}
  function sendImage(){
    if(!current.value)return
    // #ifdef MP-WEIXIN
    const path=current.value
    if(typeof uni.showShareImageMenu==='function'){
      uni.showShareImageMenu({path,fail:e=>{if(!/cancel/i.test(e.errMsg)&&current.value===path)preview()}})
      return
    }
    // #endif
    preview()
  }
  function save(){
    const path=current.value
    // #ifdef MP-WEIXIN
    if(path)void savePosterWithPermission(path,uni,()=>path===current.value&&visible.value)
    // #endif
    // #ifndef MP-WEIXIN
    preview()
    // #endif
  }
  return {visible,busy,message,code,style,current,cover,open,generate,select,preview,sendImage,save,clear}
}
