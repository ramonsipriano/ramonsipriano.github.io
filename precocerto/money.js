export function cents(n){if(!Number.isFinite(n)||n<0||n>1e9)throw Error('Valor inválido');return Math.round((n+Number.EPSILON)*100)}
export function line(q,p){
 if(!Number.isFinite(q)||q<=0||q>1e6)throw Error('Quantidade inválida');
 const v=(BigInt(Math.round(q*1000))*BigInt(cents(p))+500n)/1000n;
 if(v>BigInt(Number.MAX_SAFE_INTEGER))throw Error('O subtotal excede o limite seguro.');
 return Number(v);
}
