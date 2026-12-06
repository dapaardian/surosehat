class Queue {
  constructor(items=[]){this.items=[...items];this.head=0;}
  enqueue(value){this.items.push(value);return this.size();}
  dequeue(){if(this.isEmpty())return null;const v=this.items[this.head++];if(this.head>64&&this.head*2>this.items.length){this.items=this.items.slice(this.head);this.head=0;}return v;}
  front(){return this.items[this.head]??null;} isEmpty(){return this.size()===0;} size(){return this.items.length-this.head;} display(){return this.items.slice(this.head);}
}
module.exports=Queue;
