class Stack {
  constructor(limit=100){this.items=[];this.limit=limit;}
  push(value){if(this.items.length>=this.limit)throw new Error('Batas undo tercapai');this.items.push(value);return this.size();}
  pop(){return this.items.pop()??null;} peek(){return this.items.at(-1)??null;} isEmpty(){return this.items.length===0;} size(){return this.items.length;} display(){return [...this.items];}
}
module.exports=Stack;
