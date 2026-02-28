document.addEventListener("DOMContentLoaded", () => {
  const todoInput = document.getElementById("todo-input");
  const addTaskButton = document.getElementById("add-task-btn");
  const todoList = document.getElementById("todo-list");

  let tasks = JSON.parse(localStorage.getItem("tasks")) || []; // This gives the tasks from localstorage in case their is no task then gives empty array

  tasks.forEach((task) => renderTasks(task)); // used foreach loop to travel on array and display it

  addTaskButton.addEventListener("click", () => {
    const taskText = todoInput.value.trim(); // used to record the task and remove the extra space
    if (taskText == "") return; // check whether the entered task is blank

    const newTask = {
      id: Date.now(),
      text: taskText,
      completed: false,
    };
    tasks.push(newTask); // push the new task in the array tasks
    saveTasks(); // save the tasks in the local storage
    renderTasks(newTask); // display the tasks on the DOM
    todoInput.value = ""; // clear input area
  });

  function renderTasks(task) {
    const li = document.createElement("li");  // creates a li element
    li.setAttribute("data-id", task.id);  // sets a attribute id
    if (task.completed) li.classList.add("completed");  // add css class completed
    li.innerHTML = `
    <span>${task.text}</span>
    <button> Delete </button>`; // add inner html

    li.addEventListener("click", (e) => {
      if (e.target.tagName === "BUTTON") return;  // safeside condition: return nothing when clicked button
      task.completed = !task.completed; // reverse the task completion status
      li.classList.toggle("completed"); // this adds/removes the class completed 
      saveTasks();
    });

    li.querySelector("button").addEventListener("click", (e) => {
      e.stopPropagation();
      tasks = tasks.filter((t) => t.id !== task.id);
      li.remove();
      saveTasks();
    });
    todoList.append(li);
  }

  function saveTasks() {
    localStorage.setItem("tasks", JSON.stringify(tasks));
  }
});
