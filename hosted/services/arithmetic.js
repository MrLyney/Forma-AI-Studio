// Parse a small numeric expression grammar without evaluating user JavaScript.
export function calculate(input, helpers){
    const tokens=input.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|(?:Math\.)?[a-zA-Z_]+|\*\*|[^\s]/gi)||[];
    let i=0;
    const ops={'+':1,'-':1,'*':2,'/':2,'%':2,'**':3,'^':3};
    function need(symbol){if(tokens[i++]!==symbol)throw Error('Ожидалось '+symbol)}
    function args(end){
        const list=[];
        if(tokens[i]!==end){
            list.push(parse(1));
            while(tokens[i]===','){i++;list.push(parse(1))}
        }
        need(end);
        return list;
    }
    function parse(min){
        const t=tokens[i++];
        let a;
        if(t==='('){a=parse(1);need(')')}
        else if(t==='[')a=args(']');
        else if(t==='-'||t==='+')a=(t==='-'?-1:1)*parse(3);
        else if(Number.isFinite(Number(t)))a=Number(t);
        else{
            const math=t?.startsWith('Math.');
            const name=math?t.slice(5):t;
            const obj=math?Math:helpers;
            if(!Object.hasOwn(obj,name))throw Error('Неизвестная операция');
            const f=obj[name];
            if(typeof f==='number')a=f;
            else{need('(');a=f(...args(')'))}
        }
        while(Object.hasOwn(ops,tokens[i])&&ops[tokens[i]]>=min){
            const op=tokens[i++],level=ops[op];
            const b=parse(level+(level===3?0:1));
            if(typeof a!=='number'||typeof b!=='number')throw Error('Ожидалось число');
            a=op==='+'?a+b:op==='-'?a-b:op==='*'?a*b:op==='/'?a/b:op==='%'?a%b:a**b;
        }
        return a;
    }
    const value=parse(1);
    if(i!==tokens.length||!Number.isFinite(value))throw Error('Некорректное выражение');
    return value;
}
