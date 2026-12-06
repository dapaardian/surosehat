class Node{constructor(value){this.value=value;this.next=null;}}
class LinkedList{
 constructor(){this.head=null;this.length=0;}
 insert(value){const n=new Node(value);if(!this.head)this.head=n;else{let c=this.head;while(c.next)c=c.next;c.next=n;}this.length++;return n;}
 search(predicate){let c=this.head;while(c){if(typeof predicate==='function'?predicate(c.value):c.value.id===predicate)return c.value;c=c.next;}return null;}
 update(id,patch){const v=this.search(id);if(!v)return false;Object.assign(v,patch);return v;}
 delete(id){let c=this.head,p=null;while(c){if(c.value.id===id){if(p)p.next=c.next;else this.head=c.next;this.length--;return c.value;}p=c;c=c.next;}return null;}
 traverse(){const out=[];let c=this.head;while(c){out.push(c.value);c=c.next;}return out;} isEmpty(){return !this.head;}
}
module.exports={LinkedList,Node};
