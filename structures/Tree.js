class TreeNode{constructor(id,name,type='wilayah',data={}){this.id=id;this.name=name;this.type=type;this.data=data;this.children=[];}}
class Tree{
 constructor(root=new TreeNode('surabaya','Kota Surabaya','kota')){this.root=root;}
 insertNode(parentId,node){const p=this.searchNode(parentId);if(!p)return false;p.children.push(node);return node;}
 searchNode(id,node=this.root){if(!node)return null;if(node.id===id)return node;for(const c of node.children){const found=this.searchNode(id,c);if(found)return found;}return null;}
 deleteNode(id,node=this.root){const i=node.children.findIndex(c=>c.id===id);if(i>=0)return node.children.splice(i,1)[0];for(const c of node.children){const result=this.deleteNode(id,c);if(result)return result;}return null;}
 findChildren(id){return this.searchNode(id)?.children||[];}
 preorderTraversal(node=this.root,out=[]){if(!node)return out;out.push(node);node.children.forEach(c=>this.preorderTraversal(c,out));return out;}
 postorderTraversal(node=this.root,out=[]){if(!node)return out;node.children.forEach(c=>this.postorderTraversal(c,out));out.push(node);return out;}
 displayTree(){return this.preorderTraversal().map(n=>({id:n.id,name:n.name,type:n.type,depth:this.depth(n.id)}));}
 depth(id,node=this.root,d=0){if(node.id===id)return d;for(const c of node.children){const x=this.depth(id,c,d+1);if(x>=0)return x;}return -1;}
}
module.exports={Tree,TreeNode};
