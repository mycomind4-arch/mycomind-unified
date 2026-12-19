const template=document.createElement("template");
template.innerHTML=`
<style>
:host{display:inline-flex;align-items:center;flex:0 0 auto;margin:0;color:#aab7d8;font:inherit}
.shell{display:flex;align-items:center;gap:3px;min-height:30px;padding:0;background:transparent;border:0}
.main{display:flex;align-items:center;gap:3px;flex:0 0 auto;min-width:0}
button,select{font:inherit;color:inherit}
.talk svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
button{display:grid;place-items:center;width:30px;height:30px;padding:0;border:1px solid transparent;border-radius:7px;background:transparent;color:#8292b5;font-size:13px;cursor:pointer;transition:background .15s,border-color .15s,color .15s}
button:hover{background:rgba(126,143,205,.09);border-color:rgba(126,143,205,.16);color:#e3eaff}
button:focus-visible,select:focus-visible,summary:focus-visible{outline:2px solid #9d8cff;outline-offset:2px}
button.primary{width:30px;height:30px;color:#9b9be9;border-color:rgba(145,131,255,.16);background:rgba(116,101,210,.08);font-size:14px}
button.primary:hover{background:rgba(116,101,210,.18);color:#d5d0ff}
button.danger{color:#b77e8d}
.orb{width:6px;height:6px;flex:0 0 6px;border-radius:50%;background:#64718e}
:host([state="recording"]) .orb{background:#ff718b;box-shadow:0 0 8px #ff718b;animation:pulse 1.2s infinite}
:host([state="speaking"]) .orb{background:#68d7ed;box-shadow:0 0 7px #68d7ed}
.status{display:none;min-width:0;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:9px;color:#7888ad}
:host([state="recording"]) .status,:host([state="transcribing"]) .status,:host([state="speaking"]) .status,:host([state="error"]) .status,:host([state="muted"]) .status{display:block}
.orb{display:none}
:host([state="recording"]) .orb,:host([state="speaking"]) .orb{display:block}
.mode{width:100%;background:#080e20;border:1px solid rgba(133,153,215,.16);border-radius:7px;padding:7px;font-size:11px}
.options{position:relative}
.options summary{display:grid;place-items:center;width:27px;height:27px;list-style:none;cursor:pointer;border:1px solid transparent;border-radius:7px;color:#7585aa;font-size:17px;line-height:1}
.options summary::-webkit-details-marker{display:none}
.options[open] summary,.options summary:hover{background:rgba(126,143,205,.09);color:#dce5ff}
.menu{position:absolute;z-index:20;right:0;bottom:34px;width:210px;padding:8px;border:1px solid rgba(126,143,205,.22);border-radius:9px;background:#080d1c;box-shadow:0 12px 34px #0009}
.menu label{display:block;margin:2px 0 5px;color:#7888ad;font-size:9px}
.menu button{display:flex;justify-content:flex-start;gap:8px;width:100%;height:auto;padding:7px 8px;text-align:left;font-size:10px}
.menu .mode{margin-bottom:5px}
.transcript,.hint{display:none}
:host([state="recording"]) .transcript,:host([state="transcribing"]) .transcript,:host([state="error"]) .transcript{display:block;margin:2px 0 4px;padding:5px 8px;border-left:2px solid rgba(142,129,255,.4);color:#aab8d8;font-size:10px;overflow-wrap:anywhere}
@keyframes pulse{50%{box-shadow:0 0 0 5px transparent}}
</style>
<section class="shell" aria-label="MycoMind voice controls">
 <div class="main"><button class="primary talk" type="button" aria-label="Start voice input" title="Start voice input"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3"></rect><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5M8.5 21.5h7"></path></svg></button><span class="orb" aria-hidden="true"></span><span class="status" role="status" aria-live="polite">Voice ready</span></div>
 <details class="options"><summary aria-label="Voice options" title="Voice options">⋯</summary><div class="menu"><label for="voiceMode">VOICE MODE</label><select class="mode" id="voiceMode" aria-label="Voice interaction mode"><option value="push">Push to talk</option><option value="handsfree">Hands-free conversation</option><option value="wake">Wake word · Hey MycoMind</option></select><button class="mute" type="button" aria-pressed="false">◌ <span>Mute microphone</span></button><button class="wake-stop" type="button">Ⅱ <span>Disable wake word</span></button><button class="stop danger" type="button">■ <span>Stop voice</span></button></div></details>
 <div class="transcript" aria-live="polite"></div>
</section>`;
export class MycoMindVoiceControl extends HTMLElement{
 constructor(){super();this.attachShadow({mode:"open"}).append(template.content.cloneNode(true));this._muted=false}
 connectedCallback(){this.shadowRoot.querySelector(".talk").addEventListener("click",()=>this.emit("voice-toggle"));this.shadowRoot.querySelector(".stop").addEventListener("click",()=>{this.emit("voice-stop");this.shadowRoot.querySelector(".options").open=false});this.shadowRoot.querySelector(".wake-stop").addEventListener("click",()=>{this.emit("voice-wake-stop");this.shadowRoot.querySelector(".options").open=false});this.shadowRoot.querySelector(".mute").addEventListener("click",()=>this.emit("voice-mute",{muted:!this._muted}));this.shadowRoot.querySelector(".mode").addEventListener("change",e=>{this.emit("voice-mode",{mode:e.target.value});this.shadowRoot.querySelector(".options").open=false});this.shadowRoot.addEventListener("click",e=>{if(e.target.closest(".menu button")&&!e.target.closest(".mode"))this.shadowRoot.querySelector(".options").open=false})}
 emit(name,detail={}){this.dispatchEvent(new CustomEvent(name,{bubbles:true,composed:true,detail}))}
 setState(state,message){this.setAttribute("state",state);this.shadowRoot.querySelector(".status").textContent=message||({idle:"Voice ready",recording:"Listening · click mic to finish",transcribing:"Transcribing locally…",speaking:"Speaking",muted:"Microphone muted",error:"Voice unavailable"}[state]||state);const talk=this.shadowRoot.querySelector(".talk");talk.innerHTML=state==="recording"?"■":'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3"></rect><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5M8.5 21.5h7"></path></svg>';talk.title=state==="recording"?"Finish recording":this.shadowRoot.querySelector(".mode").value==="wake"?"Enable or disable wake word":"Start voice input";talk.setAttribute("aria-label",talk.title)}
 setTranscript(value){this.shadowRoot.querySelector(".transcript").textContent=value||""}
 setMode(mode){this.shadowRoot.querySelector(".mode").value=mode}
 setMuted(value){this._muted=!!value;this.shadowRoot.querySelector(".mute").setAttribute("aria-pressed",String(this._muted));this.shadowRoot.querySelector(".mute span").textContent=this._muted?"Unmute microphone":"Mute microphone"}
}
if(!customElements.get("mycomind-voice-control"))customElements.define("mycomind-voice-control",MycoMindVoiceControl);
