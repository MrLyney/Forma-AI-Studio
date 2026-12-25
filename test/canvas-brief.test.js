import assert from "node:assert/strict";
import {createLlmService} from "../src/services/llm-service.js";
for(const mode of ["answer","clarify","edit"]){
    let calls=0;
    const question=mode==="answer"?"":"Какой цвет выбрать?";
    const client={models:{generateContent:async({contents,config})=>{
        calls++;
        assert.match(JSON.stringify(contents),/button/);
        if(config.responseSchema?.properties.mode)
            return {text:JSON.stringify({mode,goal:"Button",criteria:["keep focus"],question})};
        assert.match(JSON.stringify(contents),/keep focus/);
        return {text:JSON.stringify({explanation:"Готово\n\n- Кнопка",edits:[{search:"button",replace:"button1"}]})};
    }}};
    const model="gemini-3.5-flash";
    const service=createLlmService({client,defaultModel:model,fixedModels:[model]});
    const result=await service.generateCanvasEdit({instruction:"button",code:"button",model});
    assert.equal(calls,mode==="clarify"?1:2);
    assert.equal(result.updatedCode,mode==="edit"?"button1":"");
    if(question)assert(result.explanation.endsWith(question));
}
console.log("PASS Canvas edit, question, clarification");
